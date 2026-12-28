import { defineConfig } from "vitest/config";

// Newer Node versions have their own localStorage, which hides jsdom's.
const nodeHasWebStorage = process.allowedNodeEnvironmentFlags.has("--experimental-webstorage");

export default defineConfig({
  // Reads the "@/..." alias from tsconfig.json.
  resolve: {
    tsconfigPaths: true,
    // Next.js provides this package itself; it isn't installed on its own.
    alias: { "server-only": "next/dist/compiled/server-only/empty.js" },
  },
  test: {
    // Tests that need a browser opt in with `// @vitest-environment jsdom`.
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup.ts"],
    // Dates read the same on every machine.
    env: { TZ: "UTC" },
    execArgv: nodeHasWebStorage ? ["--no-experimental-webstorage"] : [],
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
