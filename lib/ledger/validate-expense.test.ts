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
