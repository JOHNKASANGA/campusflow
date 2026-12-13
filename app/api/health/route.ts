import { checkDb } from "@/lib/health";
import { createClient } from "@/lib/supabase/server";

// GET /api/health → 200 {db:"ok"} or 503 {db:"down"}. No internal details are exposed.
export async function GET() {
  let db: "ok" | "down" = "down";
  try {
    db = await checkDb(await createClient());
  } catch {
    // client could not be created (e.g. missing env); db stays "down"
  }
  return Response.json({ db }, { status: db === "ok" ? 200 : 503 });
}
