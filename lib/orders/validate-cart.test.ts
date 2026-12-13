import { describe, expect, it } from "vitest";
import { orderErrorMessage, parseCart } from "./validate-cart";

const S = "00000000-0000-4000-8000-0000000000e1";
const P1 = "00000000-0000-4000-8000-0000000000f1";
const P2 = "00000000-0000-4000-8000-0000000000f2";

const entries = (o: Record<string, string>) => Object.entries(o) as [string, string][];

describe("parseCart", () => {
  it("keeps positive quantities, skips empty and zero, ignores price fields", () => {
    expect(parseCart(entries({ storeId: S, [`qty_${P1}`]: "2", [`qty_${P2}`]: "0", price_kobo: "1" }))).toEqual({
      ok: true,
      storeId: S,
      items: [{ product_id: P1, qty: 2 }],
    });
  });

  it("rejects an empty cart, a bad store id, bad product ids and bad quantities", () => {
    expect(parseCart(entries({ storeId: S, [`qty_${P1}`]: "" }))).toEqual({ ok: false, error: "Choose at least one item." });
    expect(parseCart(entries({ storeId: "x", [`qty_${P1}`]: "1" })).ok).toBe(false);
    expect(parseCart(entries({ storeId: S, "qty_not-a-uuid": "1" })).ok).toBe(false);
    expect(parseCart(entries({ storeId: S, [`qty_${P1}`]: "-1" })).ok).toBe(false);
    expect(parseCart(entries({ storeId: S, [`qty_${P1}`]: "1.5" })).ok).toBe(false);
  });

  it("treats 00 as zero (skipped), not as an invalid item", () => {
    expect(parseCart(entries({ storeId: S, [`qty_${P1}`]: "00", [`qty_${P2}`]: "1" }))).toEqual({
      ok: true,
      storeId: S,
      items: [{ product_id: P2, qty: 1 }],
    });
  });

  it("caps quantity per item at 1000", () => {
    expect(parseCart(entries({ storeId: S, [`qty_${P1}`]: "1000" })).ok).toBe(true);
    expect(parseCart(entries({ storeId: S, [`qty_${P1}`]: "1001" })).ok).toBe(false);
  });
});

describe("orderErrorMessage", () => {
  it("maps known database codes and hides unknown errors", () => {
    expect(orderErrorMessage("insufficient_stock")).toMatch(/Not enough stock/);
    expect(orderErrorMessage("own_store")).toMatch(/own store/);
    expect(orderErrorMessage("too_many_pending")).toMatch(/3 unpaid orders/);
    expect(orderErrorMessage("too_many_orders")).toMatch(/20 orders today/);
    expect(orderErrorMessage('relation "x" does not exist')).toBe("Could not create the order. Try again.");
    expect(orderErrorMessage(undefined)).toBe("Could not create the order. Try again.");
  });
});

describe("parseCart line cap", () => {
  it("rejects more than 50 different items", () => {
    const o: Record<string, string> = { storeId: S };
    for (let i = 0; i < 51; i++) o[`qty_00000000-0000-4000-8000-${String(i).padStart(12, "0")}`] = "1";
    expect(parseCart(entries(o))).toEqual({ ok: false, error: "At most 50 different items per order." });
  });

  it("accepts exactly 50", () => {
    const o: Record<string, string> = { storeId: S };
    for (let i = 0; i < 50; i++) o[`qty_00000000-0000-4000-8000-${String(i).padStart(12, "0")}`] = "1";
    expect(parseCart(entries(o)).ok).toBe(true);
  });
});
