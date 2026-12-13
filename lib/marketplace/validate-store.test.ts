import { describe, expect, it } from "vitest";
import { normaliseNigerianMobile, validateStore } from "./validate-store";

describe("normaliseNigerianMobile", () => {
  it("converts local, +234 and 234 forms to 234XXXXXXXXXX", () => {
    expect(normaliseNigerianMobile("0801 234 5678")).toBe("2348012345678");
    expect(normaliseNigerianMobile("+234-701-234-5678")).toBe("2347012345678");
    expect(normaliseNigerianMobile("2349012345678")).toBe("2349012345678");
  });

  it("rejects non-mobile or malformed numbers", () => {
    expect(normaliseNigerianMobile("0601 234 5678")).toBeNull();
    expect(normaliseNigerianMobile("080123")).toBeNull();
    expect(normaliseNigerianMobile("+44 7700 900123")).toBeNull();
  });
});

describe("validateStore", () => {
  it("accepts a name and normalises the WhatsApp number", () => {
    expect(validateStore({ storeName: "  Ada's   Snacks ", whatsappNumber: "08012345678" })).toEqual({
      ok: true,
      data: { storeName: "Ada's Snacks", whatsappNumber: "2348012345678" },
    });
  });

  it("treats an empty WhatsApp number as none", () => {
    expect(validateStore({ storeName: "Ada", whatsappNumber: "  " })).toEqual({
      ok: true,
      data: { storeName: "Ada", whatsappNumber: null },
    });
  });

  it("rejects a too-short or too-long name, a bad number, and non-string input", () => {
    expect(validateStore({ storeName: "A" }).ok).toBe(false);
    expect(validateStore({ storeName: "x".repeat(61) }).ok).toBe(false);
    expect(validateStore({ storeName: "Ada", whatsappNumber: "12345" }).ok).toBe(false);
    expect(validateStore({ storeName: 42 }).ok).toBe(false);
  });

  it("accepts names of exactly 2 and 60 characters", () => {
    expect(validateStore({ storeName: "ab" }).ok).toBe(true);
    expect(validateStore({ storeName: "x".repeat(60) }).ok).toBe(true);
  });
});
