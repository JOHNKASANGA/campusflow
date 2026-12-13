import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { parseChargeSuccess, verifyPaystackSignature } from "./webhook";

const SECRET = "sk_test_dummy";
const sign = (body: string, key = SECRET) => createHmac("sha512", key).update(body).digest("hex");
const REF = "cf_" + "a".repeat(32);

describe("verifyPaystackSignature", () => {
  const body = JSON.stringify({ event: "charge.success" });

  it("accepts the correct HMAC-SHA512 signature", () => {
    expect(verifyPaystackSignature(body, sign(body), SECRET)).toBe(true);
  });

  it("rejects a wrong key, a tampered body, and a missing or malformed signature", () => {
    expect(verifyPaystackSignature(body, sign(body, "sk_test_other"), SECRET)).toBe(false);
    expect(verifyPaystackSignature(body + " ", sign(body), SECRET)).toBe(false);
    expect(verifyPaystackSignature(body, null, SECRET)).toBe(false);
    expect(verifyPaystackSignature(body, "abc", SECRET)).toBe(false);
  });

  it("rejects everything when the secret is not configured", () => {
    expect(verifyPaystackSignature(body, sign(body, ""), "")).toBe(false);
  });
});

describe("parseChargeSuccess", () => {
  const ok = { event: "charge.success", data: { reference: REF, amount: 300000, status: "success", currency: "NGN" } };

  it("extracts reference and amount from a successful NGN charge", () => {
    expect(parseChargeSuccess(ok)).toEqual({ reference: REF, amountKobo: 300000 });
  });

  it("ignores other events, failed charges, other currencies and foreign references", () => {
    expect(parseChargeSuccess({ ...ok, event: "transfer.success" })).toBeNull();
    expect(parseChargeSuccess({ ...ok, data: { ...ok.data, status: "failed" } })).toBeNull();
    expect(parseChargeSuccess({ ...ok, data: { ...ok.data, currency: "USD" } })).toBeNull();
    expect(parseChargeSuccess({ ...ok, data: { ...ok.data, reference: "T123456" } })).toBeNull();
  });

  it("ignores bad amounts and non-objects", () => {
    expect(parseChargeSuccess({ ...ok, data: { ...ok.data, amount: "300000" } })).toBeNull();
    expect(parseChargeSuccess({ ...ok, data: { ...ok.data, amount: 1.5 } })).toBeNull();
    expect(parseChargeSuccess(null)).toBeNull();
  });
});
