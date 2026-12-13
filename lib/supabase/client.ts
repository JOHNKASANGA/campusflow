import { createBrowserClient } from "@supabase/ssr";
import { getPublicSupabaseEnv } from "./env";

// Supabase client for Client Components (runs in the browser).
// Uses only the publishable key; RLS decides what it may read or write.
export function createClient() {
  const { url, key } = getPublicSupabaseEnv();
  return createBrowserClient(url, key);
}
