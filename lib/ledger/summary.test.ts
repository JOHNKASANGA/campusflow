import { describe, expect, it } from "vitest";
import { parsePeriod, periodStart, summarise } from "./summary";

describe("summarise", () => {
  it("computes profit as sales − cost of goods − expenses − refunds, in kobo", () => {
    expect(
      summarise([
        { type: "sale", amount_kobo: 450000 },
        { type: "cogs", amount_kobo: 280000 },
        { type: "expense", amount_kobo: 50000 },
        { type: "sale", amount_kobo: 100000 },
        { type: "refund", amount_kobo: 10000 },
      ]),
    ).toEqual({ sales: 550000, cogs: 280000, expenses: 50000, refunds: 10000, profit: 210000 });
  });

  it("returns zeros for no entries and allows a negative profit", () => {
    expect(summarise([])).toEqual({ sales: 0, cogs: 0, expenses: 0, refunds: 0, profit: 0 });
    expect(summarise([{ type: "expense", amount_kobo: 500 }]).profit).toBe(-500);
  });
});

describe("periodStart", () => {
  const now = new Date("2026-12-13T15:00:00Z");

  it("gives the first included day for each period", () => {
    expect(periodStart("today", now)).toBe("2026-12-13");
    expect(periodStart("7d", now)).toBe("2026-12-07");
    expect(periodStart("30d", now)).toBe("2026-11-14");
    expect(periodStart("all", now)).toBeNull();
  });

  it("crosses month and year boundaries", () => {
    expect(periodStart("7d", new Date("2027-01-03T00:30:00Z"))).toBe("2026-12-28");
  });
});

describe("parsePeriod", () => {
  it("accepts known periods and falls back to 30 days", () => {
    expect(parsePeriod("7d")).toBe("7d");
    expect(parsePeriod("forever")).toBe("30d");
    expect(parsePeriod(["7d"])).toBe("30d");
    expect(parsePeriod(undefined)).toBe("30d");
  });
});
