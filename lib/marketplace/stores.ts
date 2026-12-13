import type { SupabaseClient } from "@supabase/supabase-js";

export type Store = { id: string; store_name: string; whatsapp_number: string | null };

// The vendor's own store, or null if they have not created one yet.
// Takes the request's Supabase client so it runs as the logged-in user under RLS.
export async function getMyStore(supabase: SupabaseClient, ownerId: string): Promise<Store | null> {
  const { data, error } = await supabase
    .from("vendors")
    .select("id, store_name, whatsapp_number")
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (error) throw new Error("Could not load store");
  return data;
}
