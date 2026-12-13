import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Paystack signs each webhook body with HMAC-SHA512 using the secret key and sends the hex
// digest in the x-paystack-signature header. Compared in constant time so the signature
// cannot be guessed byte by byte from response timing.
export function verifyPaystackSignature(rawBody: string | Buffer, signature: string | null, secret: string): boolean {
  if (!signature || !secret || !/^[0-9a-f]{128}$/i.test(signature)) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

export type ChargeSuccess = { reference: string; amountKobo: number };

// Extracts what confirm_payment needs from a charge.success event; null for anything else.
export function parseChargeSuccess(body: unknown): ChargeSuccess | null {
  if (typeof body !== "object" || body === null) return null;
  const event = (body as { event?: unknown }).event;
  const data = (body as { data?: Record<string, unknown> }).data;
  if (event !== "charge.success" || !data) return null;
  const { reference, amount, status, currency } = data;
  if (status !== "success" || currency !== "NGN") return null;
  if (typeof reference !== "string" || !/^cf_[0-9a-f]{32}$/.test(reference)) return null;
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0) return null;
  return { reference, amountKobo: amount };
}

type RpcClient = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { code?: string } | null }> };
export type ConfirmResult = "paid" | "already_paid" | "amount_mismatch" | "not_found";

// Runs the confirm_payment DB function with a server (secret-key) client. Throws on a DB error.
export async function confirmPayment(supabase: RpcClient, charge: ChargeSuccess): Promise<ConfirmResult> {
  const { data, error } = await supabase.rpc("confirm_payment", {
    p_reference: charge.reference,
    p_amount_kobo: charge.amountKobo,
  });
  if (error) throw new Error(error.code ?? "rpc error");
  return data as ConfirmResult;
}

// Paystack events are a few KB. Read at most maxBytes so a huge body can't tie up the function;
// returns null when the body is larger (checked by Content-Length first, then while streaming).
// Returns the exact bytes so the signature is checked over what Paystack signed.
export async function readBodyCapped(request: Request, maxBytes: number): Promise<Buffer | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!request.body) return Buffer.alloc(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
