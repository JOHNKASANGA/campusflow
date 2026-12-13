import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const createAdminClient = vi.fn(() => ({ rpc }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => createAdminClient() }));

const { POST } = await import("./route");

const SECRET = "sk_test_dummy";
const REF = "cf_" + "b".repeat(32);
const charge = { event: "charge.success", data: { reference: REF, amount: 300000, status: "success", currency: "NGN" } };

function req(body: unknown, signWith: string | null = SECRET) {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  const headers: Record<string, string> = {};
  if (signWith !== null) headers["x-paystack-signature"] = createHmac("sha512", signWith).update(raw).digest("hex");
  return new Request("http://localhost/api/paystack/webhook", { method: "POST", body: raw, headers });
}

beforeEach(() => {
  rpc.mockReset();
  createAdminClient.mockImplementation(() => ({ rpc }));
  rpc.mockResolvedValue({ data: "paid", error: null });
  vi.stubEnv("PAYSTACK_SECRET_KEY", SECRET);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/paystack/webhook", () => {
  it("confirms a signed charge.success with its reference and amount", async () => {
    const res = await POST(req(charge));
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("confirm_payment", { p_reference: REF, p_amount_kobo: 300000 });
  });

  it("returns 500 and logs when the Paystack key is not configured", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "");
    expect((await POST(req(charge))).status).toBe(500);
    expect(console.error).toHaveBeenCalledWith("webhook: PAYSTACK_SECRET_KEY not set");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns 500 with a generic body when the admin client cannot be created", async () => {
    createAdminClient.mockImplementation(() => {
      throw new Error("Missing SUPABASE_SECRET_KEY");
    });
    const res = await POST(req(charge));
    expect(res.status).toBe(500);
    expect(await res.text()).toBe("error");
  });

  it("returns 200 and logs an unknown reference", async () => {
    rpc.mockResolvedValue({ data: "not_found", error: null });
    expect((await POST(req(charge))).status).toBe(200);
    expect(console.error).toHaveBeenCalledWith("confirm_payment:", "not_found", REF);
  });

  it("rejects unsigned and wrongly signed requests without touching the database", async () => {
    expect((await POST(req(charge, null))).status).toBe(401);
    expect((await POST(req(charge, "sk_test_attacker"))).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("acknowledges other events and malformed JSON without confirming anything", async () => {
    expect((await POST(req({ ...charge, event: "charge.failed" }))).status).toBe(200);
    expect((await POST(req("not json"))).status).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns 500 on a database error so Paystack retries", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "57014" } });
    expect((await POST(req(charge))).status).toBe(500);
  });

  it("returns 200 for amount mismatch (no retry) and logs it", async () => {
    rpc.mockResolvedValue({ data: "amount_mismatch", error: null });
    expect((await POST(req(charge))).status).toBe(200);
    expect(console.error).toHaveBeenCalledWith("confirm_payment:", "amount_mismatch", REF);
  });
});

describe("webhook body size limit", () => {
  it("rejects a body over 64 KB with 413 before verifying or touching the database", async () => {
    const big = JSON.stringify({ ...charge, pad: "x".repeat(70 * 1024) });
    const res = await POST(req(big));
    expect(res.status).toBe(413);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects a declared Content-Length over the limit without reading the body", async () => {
    const r = new Request("http://localhost/api/paystack/webhook", {
      method: "POST",
      body: "{}",
      headers: { "content-length": String(10 * 1024 * 1024) },
    });
    expect((await POST(r)).status).toBe(413);
  });

  it("still accepts a normal signed event containing non-ASCII text", async () => {
    const res = await POST(req({ ...charge, data: { ...charge.data, customer: { name: "Adé Ọlá ₦" } } }));
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledOnce();
  });
});

describe("webhook body size boundaries", () => {
  function sized(n: number) {
    // a valid JSON body of exactly n bytes
    const base = JSON.stringify({ ...charge, pad: "" });
    return JSON.stringify({ ...charge, pad: "x".repeat(n - base.length) });
  }

  it("accepts a body of exactly 64 KB and rejects one byte more", async () => {
    const ok = sized(64 * 1024);
    expect(Buffer.byteLength(ok)).toBe(65536);
    expect((await POST(req(ok))).status).toBe(200);
    expect((await POST(req(sized(64 * 1024 + 1)))).status).toBe(413);
  });

  it("enforces the cap while streaming even when Content-Length understates the size", async () => {
    const big = sized(70 * 1024);
    const r = new Request("http://localhost/api/paystack/webhook", {
      method: "POST",
      body: big,
      headers: { "content-length": "10" },
    });
    expect((await POST(r)).status).toBe(413);
  });

  it("ignores a non-numeric Content-Length and still reads (signed body accepted)", async () => {
    const raw = JSON.stringify(charge);
    const sig = createHmac("sha512", SECRET).update(raw).digest("hex");
    const r = new Request("http://localhost/api/paystack/webhook", {
      method: "POST",
      body: raw,
      headers: { "content-length": "abc", "x-paystack-signature": sig },
    });
    expect((await POST(r)).status).toBe(200);
  });
});
