import type { SupabaseClient } from "@supabase/supabase-js";

// Minimal fake of the Supabase query builder for unit tests. Every chain method records its
// call and returns the builder; awaiting it (or maybeSingle/single) resolves to `result`.
export type Call = [string, ...unknown[]];

export function fakeQuery(result: { data?: unknown; error?: unknown }, calls: Call[] = []) {
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "or", "in", "gte", "order", "limit"]) {
    q[m] = (...args: unknown[]) => {
      calls.push([m, ...args]);
      return q;
    };
  }
  const settled = { data: result.data ?? null, error: result.error ?? null };
  q.maybeSingle = async () => settled;
  q.single = async () => settled;
  q.then = (resolve: (v: unknown) => unknown) => resolve(settled);
  return q;
}

// A client whose from(table) returns a fake query with that table's result; calls are recorded per table.
export function fakeClient(
  tables: Record<string, { data?: unknown; error?: unknown }>,
  rpc?: (name: string, args: unknown) => Promise<{ data: unknown; error: unknown }>,
) {
  const calls: Record<string, Call[]> = {};
  const client = {
    from: (table: string) => {
      calls[table] ??= [];
      return fakeQuery(tables[table] ?? {}, calls[table]);
    },
    rpc: rpc ?? (async () => ({ data: [], error: null })),
  } as unknown as SupabaseClient;
  return { client, calls };
}
