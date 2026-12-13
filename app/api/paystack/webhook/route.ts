import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { confirmPayment, parseChargeSuccess, readBodyCapped, verifyPaystackSignature } from "@/lib/orders/webhook";

// Paystack → POST /api/paystack/webhook on every payment event.
// 1. Verify the signature (bad or missing → 401, nothing happens).
// 2. Ignore everything except a successful NGN charge for a CampusFlow reference.
// 3. confirm_payment marks the order paid, deducts stock and writes the ledger (idempotent).
// A missing key or database error returns 500 so Paystack retries later; other outcomes return 200.
const MAX_BODY_BYTES = 64 * 1024;

export async function POST(request: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    console.error("webhook: PAYSTACK_SECRET_KEY not set");
    return new Response("error", { status: 500 });
  }

  const raw = await readBodyCapped(request, MAX_BODY_BYTES);
  if (raw === null) return new Response("too large", { status: 413 });
  if (!verifyPaystackSignature(raw, request.headers.get("x-paystack-signature"), secret)) {
    return new Response("invalid signature", { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return new Response("ignored", { status: 200 });
  }
  const charge = parseChargeSuccess(body);
  if (!charge) return new Response("ignored", { status: 200 });

  try {
    const result = await confirmPayment(createAdminClient(), charge);
    if (result === "amount_mismatch" || result === "not_found") {
      console.error("confirm_payment:", result, charge.reference);
    }
    return new Response("ok", { status: 200 });
  } catch (e) {
    console.error("webhook failed:", e instanceof Error ? e.message : "unknown error");
    return new Response("error", { status: 500 });
  }
}
