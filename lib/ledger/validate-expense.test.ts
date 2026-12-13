import { describe, expect, it } from "vitest";
import { validateExpense } from "./validate-expense";

const now = new Date("2026-12-13T15:00:00Z");

describe("validateExpense", () => {
  it("accepts a valid expense and normalises it", () => {
    expect(validateExpense({ amount: "2,500.50", description: "  Packaging   bags ", entryDate: "2026-12-13" }, now)).toEqual({
      ok: true,
      data: { amountKobo: 250050, description: "Packaging bags", entryDate: "2026-12-13" },
    });
  });

  it("accepts tomorrow (time-zone slack) and exactly a year ago", () => {
    expect(validateExpense({ amount: "1", description: "Gas", entryDate: "2026-12-14" }, now).ok).toBe(true);
    expect(validateExpense({ amount: "1", description: "Gas", entryDate: "2025-12-13" }, now).ok).toBe(true);
  });

  it("rejects zero or bad amounts, short descriptions and bad dates", () => {
    expect(validateExpense({ amount: "0", description: "Gas", entryDate: "2026-12-13" }, now).ok).toBe(false);
    expect(validateExpense({ amount: "-5", description: "Gas", entryDate: "2026-12-13" }, now).ok).toBe(false);
    expect(validateExpense({ amount: "10", description: "G", entryDate: "2026-12-13" }, now).ok).toBe(false);
    expect(validateExpense({ amount: "10", description: "Gas", entryDate: "2026-02-30" }, now).ok).toBe(false);
    expect(validateExpense({ amount: "10", description: "Gas", entryDate: "2027-01-05" }, now).ok).toBe(false);
    expect(validateExpense({ amount: "10", description: "Gas", entryDate: "2024-01-01" }, now).ok).toBe(false);
    expect(validateExpense({ amount: 10, description: "Gas", entryDate: "2026-12-13" }, now).ok).toBe(false);
  });
});

describe("validateExpense limits", () => {
  it("rejects over ₦10,000,000 and accepts exactly ₦10,000,000", () => {
    expect(validateExpense({ amount: "10000000.01", description: "Rent", entryDate: "2026-12-13" }, now).ok).toBe(false);
    expect(validateExpense({ amount: "10000000", description: "Rent", entryDate: "2026-12-13" }, now)).toMatchObject({
      ok: true,
      data: { amountKobo: 1_000_000_000 },
    });
  });

  it("rejects a description over 200 characters and a missing date", () => {
    expect(validateExpense({ amount: "100", description: "x".repeat(201), entryDate: "2026-12-13" }, now).ok).toBe(false);
    expect(validateExpense({ amount: "100", description: "x".repeat(200), entryDate: "2026-12-13" }, now).ok).toBe(true);
    expect(validateExpense({ amount: "100", description: "Rent" }, now)).toEqual({ ok: false, error: "Pick a valid date." });
  });
});
