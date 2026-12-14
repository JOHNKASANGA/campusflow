import { describe, expect, it } from "vitest";
import { isUuid, parseQty, validateProduct } from "./validate-product";

describe("validateProduct", () => {
  it("accepts a product and applies defaults", () => {
    expect(validateProduct({ name: "  Jollof   rice ", price: "1,500" })).toEqual({
      ok: true,
      data: { name: "Jollof rice", priceKobo: 150000, costPriceKobo: 0, lowStockThreshold: 5, preorder: false, preorderLimit: null, readyDate: null },
    });
  });

  it("accepts boundary values", () => {
    const r = validateProduct({ name: "ab", price: "0.01", costPrice: "0", lowStockThreshold: "0" });
    expect(r).toEqual({
      ok: true,
      data: { name: "ab", priceKobo: 1, costPriceKobo: 0, lowStockThreshold: 0, preorder: false, preorderLimit: null, readyDate: null },
    });
  });

  it("rejects bad name, price, cost and threshold", () => {
    expect(validateProduct({ name: "a", price: "10" }).ok).toBe(false);
    expect(validateProduct({ name: "Rice", price: "" }).ok).toBe(false);
    expect(validateProduct({ name: "Rice", price: "0" }).ok).toBe(false);
    expect(validateProduct({ name: "Rice", price: "10", costPrice: "-1" }).ok).toBe(false);
    expect(validateProduct({ name: "Rice", price: "10", lowStockThreshold: "2.5" }).ok).toBe(false);
    expect(validateProduct({ name: "Rice", price: "10", lowStockThreshold: "-1" }).ok).toBe(false);
    expect(validateProduct({ name: "Rice", price: "10", lowStockThreshold: "1e2" }).ok).toBe(false);
    expect(validateProduct({ name: "Rice", price: "10", lowStockThreshold: "0x10" }).ok).toBe(false);
  });
});

describe("validateProduct price ceiling", () => {
  it("accepts ₦10,000,000 and rejects anything above", () => {
    expect(validateProduct({ name: "Rice", price: "10000000" })).toMatchObject({ ok: true, data: { priceKobo: 1_000_000_000 } });
    expect(validateProduct({ name: "Rice", price: "10000000.01" }).ok).toBe(false);
  });
});

describe("parseQty", () => {
  it("restock accepts positive whole numbers only", () => {
    expect(parseQty("12", false)).toBe(12);
    expect(parseQty("-2", false)).toBeNull();
    expect(parseQty("0", false)).toBeNull();
    expect(parseQty("1.5", false)).toBeNull();
  });

  it("adjust accepts non-zero negatives and caps size", () => {
    expect(parseQty("-2", true)).toBe(-2);
    expect(parseQty("100001", true)).toBeNull();
    expect(parseQty(null, true)).toBeNull();
  });
});

describe("isUuid", () => {
  it("accepts a uuid and rejects anything else", () => {
    expect(isUuid("00000000-0000-4000-8000-0000000000a1")).toBe(true);
    expect(isUuid("1 or 1=1")).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });
});

describe("validateProduct pre-orders", () => {
  // 14 Dec 2026, 23:30 UTC = 15 Dec 00:30 in Lagos
  const now = new Date("2026-12-14T23:30:00Z");
  const base = { name: "Cake", price: "5000", preorder: "on" };

  it("requires a limit of 1–10,000 when pre-orders are on", () => {
    expect(validateProduct({ ...base }, now).ok).toBe(false);
    expect(validateProduct({ ...base, preorderLimit: "0" }, now).ok).toBe(false);
    expect(validateProduct({ ...base, preorderLimit: "10001" }, now).ok).toBe(false);
    expect(validateProduct({ ...base, preorderLimit: "2.5" }, now).ok).toBe(false);
    expect(validateProduct({ ...base, preorderLimit: "10000" }, now)).toMatchObject({
      ok: true,
      data: { preorder: true, preorderLimit: 10000, readyDate: null },
    });
  });

  it("accepts a ready date from today (Lagos) to a year ahead", () => {
    expect(validateProduct({ ...base, preorderLimit: "5", readyDate: "2026-12-15" }, now)).toMatchObject({
      ok: true,
      data: { readyDate: "2026-12-15" },
    });
    expect(validateProduct({ ...base, preorderLimit: "5", readyDate: "2026-12-14" }, now).ok).toBe(false);
    expect(validateProduct({ ...base, preorderLimit: "5", readyDate: "2027-12-15" }, now).ok).toBe(true);
    expect(validateProduct({ ...base, preorderLimit: "5", readyDate: "2027-12-16" }, now).ok).toBe(false);
  });

  it("rejects malformed or impossible dates", () => {
    // 2027-02-30 and 2027-04-31 are inside the allowed range, so only the impossible-date check catches them
    for (const d of ["15/12/2026", "2027-02-30", "2027-04-31", "2026-13-01", "tomorrow"]) {
      expect(validateProduct({ ...base, preorderLimit: "5", readyDate: d }, now).ok).toBe(false);
    }
  });

  it("clears limit and date when pre-orders are off", () => {
    expect(validateProduct({ name: "Cake", price: "5000", preorderLimit: "5", readyDate: "2026-12-20" }, now)).toMatchObject({
      ok: true,
      data: { preorder: false, preorderLimit: null, readyDate: null },
    });
  });
});

describe("validateProduct saved ready date", () => {
  const now = new Date("2026-12-20T10:00:00Z");
  const base = { name: "Cake", price: "5000", preorder: "on", preorderLimit: "5" };

  it("keeps an unchanged past ready date so the product can still be edited", () => {
    expect(validateProduct({ ...base, readyDate: "2026-12-18" }, now, "2026-12-18")).toMatchObject({
      ok: true,
      data: { readyDate: "2026-12-18" },
    });
  });

  it("still refuses a new past date", () => {
    expect(validateProduct({ ...base, readyDate: "2026-12-17" }, now, "2026-12-18").ok).toBe(false);
  });
});
