"use server";

import { redirect } from "next/navigation";
import { requireVendor } from "@/lib/auth/session";
import { isUuid } from "@/lib/ids";

export type FulfilState = { error?: string };

// Marks one of the vendor's paid orders as delivered. The fulfil_order DB function checks that
// the caller owns the order's store and that the order is paid.
export async function markDelivered(_prev: FulfilState, formData: FormData): Promise<FulfilState> {
  const { supabase } = await requireVendor();
  const id = formData.get("orderId");
  if (!isUuid(id)) return { error: "Order not found." };

  const { data, error } = await supabase.rpc("fulfil_order", { p_order_id: id });
  if (error) {
    console.error("fulfil_order failed:", error.code ?? "unknown");
    return { error: "Could not update the order. Try again." };
  }
  if (data !== true) return { error: "Only paid orders from your store can be marked delivered." };
  redirect("/vendor");
}
