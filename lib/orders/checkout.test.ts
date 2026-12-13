import { beforeEach, describe, expect, it, vi } from "vitest";

class RedirectError extends Error {
  constructor(public to: string) {
    super(`redirect:${to}`);
  }
}

const S = "00000000-0000-4000-8000-0000000000e1";
const P1 = "00000000-0000-4000-8000-0000000000f1";

const rpc = vi.fn();
const requireUser = vi.fn();
const initializeTransaction = vi.fn();

vi.mock("@/lib/auth/session", () => ({ requireUser: () => requireUser() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new RedirectError(to);
  },
}));
vi.mock("./paystack", async (orig) => ({
  ...(await orig<typeof import("./paystack")>()),
  initializeTransaction: (...a: unknown[]) => initializeTransaction(...a),
}));

const { checkout } = await import("./checkout");

function form(fields: Record<string, string>) {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => fd.set(k, v));
  return fd;
}

beforeEach(() => {
  [rpc, requireUser, initializeTransaction].forEach((f) => f.mockReset());
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://campusflow.test");
  vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test_dummy");
  rpc.mockImplementation((fn: string) =>
    fn === "create_order"
      ? { single: async () => ({ data: { order_id: "o1", reference: "cf_o1", total_kobo: 300000 }, error: null }) }
      : Promise.resolve({ error: null }),
  );
  requireUser.mockResolvedValue({ supabase: { rpc }, user: { id: "c1", email: "ada@unilag.edu.ng" } });
  initializeTransaction.mockResolvedValue("https://checkout.paystack.com/xyz");
});

describe("checkout", () => {
  it("creates the order with ids and quantities only, then redirects to Paystack", async () => {
    await expect(checkout({}, form({ storeId: S, [`qty_${P1}`]: "2", price_kobo: "1" }))).rejects.toMatchObject({
      to: "https://checkout.paystack.com/xyz",
    });
    expect(rpc).toHaveBeenCalledWith("create_order", { p_vendor_id: S, p_items: [{ product_id: P1, qty: 2 }] });
    expect(initializeTransaction).toHaveBeenCalledWith({
      email: "ada@unilag.edu.ng",
      amountKobo: 300000,
      reference: "cf_o1",
      callbackUrl: "https://campusflow.test/orders/o1",
    });
  });

  it("sends logged-out visitors to /login before anything else", async () => {
    requireUser.mockImplementation(async () => {
      throw new RedirectError("/login");
    });
    await expect(checkout({}, form({ storeId: S, [`qty_${P1}`]: "1" }))).rejects.toMatchObject({ to: "/login" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("shows a friendly message for database refusals", async () => {
    rpc.mockReturnValue({ single: async () => ({ data: null, error: { message: "insufficient_stock" } }) });
    const r = await checkout({}, form({ storeId: S, [`qty_${P1}`]: "5" }));
    expect(r.error).toMatch(/Not enough stock/);
    expect(initializeTransaction).not.toHaveBeenCalled();
  });

  it("does not call the database for an empty cart", async () => {
    const r = await checkout({}, form({ storeId: S }));
    expect(r.error).toBe("Choose at least one item.");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("creates no order when payments are not configured", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "");
    const r = await checkout({}, form({ storeId: S, [`qty_${P1}`]: "1" }));
    expect(r.error).toMatch(/not set up yet/);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("cancels the order and hides the cause when Paystack fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    initializeTransaction.mockRejectedValueOnce(new Error("Invalid key sk_test_secret"));
    const r = await checkout({}, form({ storeId: S, [`qty_${P1}`]: "1" }));
    expect(r.error).toBe("Could not start the payment. Try again.");
    expect(rpc).toHaveBeenCalledWith("cancel_pending_order", { p_order_id: "o1" });
  });

  it("cancels the order when the site URL is missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    const r = await checkout({}, form({ storeId: S, [`qty_${P1}`]: "1" }));
    expect(r.error).toBe("Could not start the payment. Try again.");
    expect(rpc).toHaveBeenCalledWith("cancel_pending_order", { p_order_id: "o1" });
  });
});
