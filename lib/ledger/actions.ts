"use server";

import { redirect } from "next/navigation";
import { requireVendor } from "@/lib/auth/session";
import { getMyStore } from "@/lib/marketplace/stores";
import { validateExpense } from "./validate-expense";

export type ExpenseFormState = { error?: string };

// Records a business expense in the vendor's ledger. The store id comes from the session;
// RLS also only lets vendors insert type 'expense' rows for their own store.
export async function addExpense(_prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const { supabase, user } = await requireVendor();
  const store = await getMyStore(supabase, user.id);
  if (!store) redirect("/vendor");

  const parsed = validateExpense(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };

  const { error } = await supabase.from("ledger_entries").insert({
    vendor_id: store.id,
    type: "expense",
    amount_kobo: parsed.data.amountKobo,
    description: parsed.data.description,
    entry_date: parsed.data.entryDate,
  });
  if (error) {
    console.error("addExpense failed:", error.code ?? "unknown");
    return { error: "Could not save the expense. Try again." };
  }
  redirect("/vendor");
}
