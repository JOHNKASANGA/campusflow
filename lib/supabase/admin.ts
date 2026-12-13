import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "./env";

// Full-access Supabase client using the SECRET key. Bypasses RLS.
// Server-only (the import above fails the build if a client component imports this file).
// Used only by the Paystack webhook, after the request signature is verified.
export function createAdminClient() {
  const { url } = getPublicSupabaseEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Missing SUPABASE_SECRET_KEY");
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}
