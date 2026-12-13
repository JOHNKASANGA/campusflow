import "server-only";

// Server-only Paystack client. Imported only by server actions/route handlers;
// PAYSTACK_SECRET_KEY has no NEXT_PUBLIC_ prefix, so it is never sent to the browser.

const INITIALIZE_URL = "https://api.paystack.co/transaction/initialize";

export class PaymentsNotConfigured extends Error {}

// Checked before creating an order, so a missing key never leaves a stock-holding pending order.
export function paymentsConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}

type InitInput = { email: string; amountKobo: number; reference: string; callbackUrl: string };

// Asks Paystack for a hosted payment page and returns its URL.
// Only an https://checkout.paystack.com URL is accepted, so a bad response cannot redirect users elsewhere.
export async function initializeTransaction(input: InitInput, fetchImpl: typeof fetch = fetch): Promise<string> {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new PaymentsNotConfigured("PAYSTACK_SECRET_KEY not set");

  const res = await fetchImpl(INITIALIZE_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      reference: input.reference,
      callback_url: input.callbackUrl,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  const body = (await res.json().catch(() => null)) as
    | { status?: boolean; data?: { authorization_url?: string } }
    | null;
  const url = body?.data?.authorization_url;
  if (!res.ok || !body?.status || typeof url !== "string" || !url.startsWith("https://checkout.paystack.com/")) {
    throw new Error("Paystack initialize failed");
  }
  return url;
}
