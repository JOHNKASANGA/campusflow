import { describe, expect, it } from "vitest";
import { isUuid, parseQty, validateProduct } from "./validate-product";

describe("validateProduct", () => {
  it("accepts a product and applies defaults", () => {
    expect(validateProduct({ name: "  Jollof   rice ", price: "1,500" })).toEqual({
      ok: true,
      data: { name: "Jollof rice", priceKobo: 150000, costPriceKobo: 0, lowStockThreshold: 5 },
    });
  });

  it("accepts boundary values", () => {
    const r = validateProduct({ name: "ab", price: "0.01", costPrice: "0", lowStockThreshold: "0" });
    expect(r).toEqual({ ok: true, data: { name: "ab", priceKobo: 1, costPriceKobo: 0, lowStockThreshold: 0 } });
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
