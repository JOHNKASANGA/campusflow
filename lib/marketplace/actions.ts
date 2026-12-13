"use server";

import { redirect } from "next/navigation";
import { requireVendor } from "@/lib/auth/session";
import { validateStore } from "./validate-store";

export type StoreFormState = { error?: string };

// Creates the vendor's store on first save, updates it after that (one store per owner).
// requireVendor runs first, so customers and logged-out users never reach the database write;
// the RLS policy also requires role = 'vendor' as a second layer.
export async function saveStore(_prev: StoreFormState, formData: FormData): Promise<StoreFormState> {
  const { supabase, user } = await requireVendor();

  const parsed = validateStore(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };

  try {
    const { error } = await supabase.from("vendors").upsert(
      {
        owner_id: user.id,
        store_name: parsed.data.storeName,
        whatsapp_number: parsed.data.whatsappNumber,
      },
      { onConflict: "owner_id" },
    );
    if (error) return { error: "Could not save the store. Try again." };
  } catch {
    return { error: "Could not save the store. Try again." };
  }
  redirect("/vendor");
}
