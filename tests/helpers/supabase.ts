import type { SupabaseClient } from "@supabase/supabase-js";

type Result = { data?: unknown; error?: { message: string; code?: string } | null };

// One finished query, e.g. from("books").select("id").eq("id", 1) becomes
// { table: "books", steps: [["select", "id"], ["eq", "id", 1]] }.
export type Query = { table: string; steps: [string, ...unknown[]][] };

export const has = (q: Query, method: string) => q.steps.some(([name]) => name === method);
export const argsOf = (q: Query, method: string) => q.steps.find(([name]) => name === method)?.slice(1);

// A stand-in for the Supabase client. `answer` decides what each query returns;
// `queries` lists what was asked, in order.
export function fakeSupabase(answer: (q: Query) => Result | undefined = () => undefined, extra: object = {}) {
  const queries: Query[] = [];
  const from = (table: string) => {
    const query: Query = { table, steps: [] };
    const builder: object = new Proxy(
      {},
      {
        get(_, method: string) {
          if (method === "then") {
            return (resolve: (r: Result) => unknown, reject: (e: unknown) => unknown) => {
              queries.push(query);
              return Promise.resolve({ data: null, error: null, ...answer(query) }).then(resolve, reject);
            };
          }
          return (...args: unknown[]) => {
            query.steps.push([method, ...args]);
            return builder;
          };
        },
      },
    );
    return builder;
  };
  return { supabase: { from, ...extra } as unknown as SupabaseClient, queries };
}
