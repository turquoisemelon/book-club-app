// Lists English text passed to t(), rich() or msg() that has no Turkish yet,
// and Turkish entries nothing uses any more. Run: npm run i18n:check
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const root = new URL("..", import.meta.url).pathname;
const CALLS = new Set(["t", "rich", "msg", "translate"]);

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.tsx?$/.test(name)) yield path;
  }
}

// The English key(s) an argument can be: a string, or either side of a ?: choice.
function keysOf(node, file, problems) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isConditionalExpression(node)) return [...keysOf(node.whenTrue, file, problems), ...keysOf(node.whenFalse, file, problems)];
  if (ts.isParenthesizedExpression(node)) return keysOf(node.expression, file, problems);
  if (ts.isTemplateExpression(node)) problems.push(`${file}: template string passed to a translation call; use {placeholders} instead`);
  return []; // A variable: its text should be marked with msg() where it's written.
}

const used = new Map();
const problems = [];
for (const dir of ["app", "components", "lib"]) {
  for (const path of files(join(root, dir))) {
    if (path.includes("/lib/i18n/tr.ts")) continue;
    const file = path.slice(root.length);
    const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
    const visit = (node) => {
      if (ts.isCallExpression(node) && node.arguments.length) {
        const callee = node.expression;
        const name = ts.isIdentifier(callee) ? callee.text : ts.isPropertyAccessExpression(callee) ? callee.name.text : "";
        if (CALLS.has(name)) {
          // translate(locale, key, vars) takes the key second.
          const arg = name === "translate" ? node.arguments[1] : node.arguments[0];
          for (const key of arg ? keysOf(arg, file, problems) : []) if (!used.has(key)) used.set(key, file);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
}

const { tr } = await import(join(root, "lib/i18n/tr.ts")).catch(() => ({ tr: null }));
const turkish = tr ?? Object.fromEntries([...readFileSync(join(root, "lib/i18n/tr.ts"), "utf8").matchAll(/^\s*("(?:[^"\\]|\\.)*")\s*:\s*("(?:[^"\\]|\\.)*")/gm)].map((m) => [JSON.parse(m[1]), JSON.parse(m[2])]));

const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
const missing = [...used].filter(([key]) => !(key in turkish));
const unused = Object.keys(turkish).filter((key) => !used.has(key));
for (const [key, text] of Object.entries(turkish)) {
  if (used.has(key) && placeholders(key) !== placeholders(text)) problems.push(`Placeholders differ: ${JSON.stringify(key)} -> ${JSON.stringify(text)}`);
}

for (const [key, file] of missing) console.log(`Missing Turkish (${file}): ${JSON.stringify(key)}`);
for (const key of unused) console.log(`Unused Turkish entry: ${JSON.stringify(key)}`);
for (const p of problems) console.log(p);
console.log(`${used.size} texts, ${missing.length} missing, ${unused.length} unused, ${problems.length} problems.`);
process.exit(missing.length || problems.length ? 1 : 0);
