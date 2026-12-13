import { beforeEach, describe, expect, it, vi } from "vitest";
import { initializeTransaction, PaymentsNotConfigured } from "./paystack";

const input = { email: "a@b.co", amountKobo: 300000, reference: "cf_abc", callbackUrl: "https://x.test/orders/1" };

function reply(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

beforeEach(() => {
  vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test_dummy");
});

describe("initializeTransaction", () => {
  it("sends the amount in kobo with the secret key and returns the checkout URL", async () => {
    const fetchImpl = reply(200, { status: true, data: { authorization_url: "https://checkout.paystack.com/abc" } });
    expect(await initializeTransaction(input, fetchImpl)).toBe("https://checkout.paystack.com/abc");
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.paystack.co/transaction/initialize");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk_test_dummy");
    expect(JSON.parse(init.body as string)).toEqual({
      email: "a@b.co",
      amount: 300000,
      reference: "cf_abc",
      callback_url: "https://x.test/orders/1",
    });
  });

  it("throws PaymentsNotConfigured without calling Paystack when the key is missing", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "");
    const fetchImpl = vi.fn();
    await expect(initializeTransaction(input, fetchImpl)).rejects.toBeInstanceOf(PaymentsNotConfigured);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects an error response and a non-Paystack redirect URL", async () => {
    await expect(initializeTransaction(input, reply(400, { status: false, message: "Invalid key" }))).rejects.toThrow(
      "Paystack initialize failed",
    );
    await expect(
      initializeTransaction(input, reply(200, { status: true, data: { authorization_url: "https://evil.test/pay" } })),
    ).rejects.toThrow("Paystack initialize failed");
  });
});
