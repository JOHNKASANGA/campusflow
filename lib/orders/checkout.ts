"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { initializeTransaction, paymentsConfigured } from "./paystack";
import { orderErrorMessage, parseCart } from "./validate-cart";

export type CheckoutState = { error?: string };

const NOT_SET_UP = "Online payment is not set up yet. Try again later.";

function siteUrl(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  if (!url) throw new Error("Missing NEXT_PUBLIC_SITE_URL");
  return url.replace(/\/$/, "");
}

// 1. Must be logged in (logged-out visitors are sent to /login).
// 2. Payments must be configured; otherwise no order is created (no stock held).
// 3. The create_order database function prices, stock-checks and records a pending order.
// 4. Paystack returns a hosted payment page; the customer is redirected there.
//    If that step fails, the order is cancelled so it stops holding stock.
// Stock is only deducted when the payment is confirmed (slice 7 webhook).
export async function checkout(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const { supabase, user } = await requireUser();

  const cart = parseCart(formData.entries());
  if (!cart.ok) return { error: cart.error };
  if (!user.email) return { error: "Your account has no email address." };
  if (!paymentsConfigured()) return { error: NOT_SET_UP };

  const { data, error } = await supabase
    .rpc("create_order", { p_vendor_id: cart.storeId, p_items: cart.items })
    .single();
  if (error || !data) {
    const message = orderErrorMessage(error?.message);
    if (message.startsWith("Could not create")) console.error("create_order failed:", error?.code ?? "no data");
    return { error: message };
  }
  const order = data as { order_id: string; reference: string; total_kobo: number };

  let paymentUrl: string;
  try {
    paymentUrl = await initializeTransaction({
      email: user.email,
      amountKobo: order.total_kobo,
      reference: order.reference,
      callbackUrl: `${siteUrl()}/orders/${order.order_id}`,
    });
  } catch (e) {
    console.error("paystack initialize failed:", e instanceof Error ? e.message : "unknown error");
    const { error: cancelError } = await supabase.rpc("cancel_pending_order", { p_order_id: order.order_id });
    if (cancelError) console.error("cancel_pending_order failed:", cancelError.code ?? "unknown");
    return { error: "Could not start the payment. Try again." };
  }
  redirect(paymentUrl);
}
