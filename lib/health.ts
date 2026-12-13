export type DbStatus = "ok" | "down";

// Minimal shape we need from a Supabase client, so tests can pass a fake.
type QueryResult = { error: unknown };
export type HealthClient = {
  from(table: string): { select(columns: string): { limit(n: number): PromiseLike<QueryResult> } };
};

// Runs the cheapest real query (one row from a publicly readable table).
// Any error or exception means "down"; the cause is never returned to the caller.
export async function checkDb(client: HealthClient): Promise<DbStatus> {
  try {
    const { error } = await client.from("vendors").select("id").limit(1);
    return error ? "down" : "ok";
  } catch {
    return "down";
  }
}
