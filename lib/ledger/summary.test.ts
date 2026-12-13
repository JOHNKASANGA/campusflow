import { describe, expect, it, vi } from "vitest";
import { fakeClient } from "@/test/fake-supabase";
import { getLedgerSummary, listRecentExpenses, parsePeriod, periodStart, summarise } from "./summary";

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

describe("getLedgerSummary / listRecentExpenses queries", () => {
  it("filters by store and period start, and sums the rows", async () => {
    const { client, calls } = fakeClient({
      ledger_entries: { data: [{ type: "sale", amount_kobo: 1000 }, { type: "expense", amount_kobo: 300 }] },
    });
    const s = await getLedgerSummary(client, "v1", "7d");
    expect(s.profit).toBe(700);
    expect(calls.ledger_entries).toContainEqual(["eq", "vendor_id", "v1"]);
    expect(calls.ledger_entries).toContainEqual(["gte", "entry_date", periodStart("7d")]);
  });

  it("applies no date filter for all time and throws a generic error on failure", async () => {
    const ok = fakeClient({ ledger_entries: { data: [] } });
    await getLedgerSummary(ok.client, "v1", "all");
    expect(ok.calls.ledger_entries.some((c) => c[0] === "gte")).toBe(false);
    const bad = fakeClient({ ledger_entries: { error: { code: "x" } } });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(getLedgerSummary(bad.client, "v1", "30d")).rejects.toThrow("Could not load figures");
    spy.mockRestore();
  });

  it("lists only this store's expenses, newest first, max 10", async () => {
    const { client, calls } = fakeClient({ ledger_entries: { data: [] } });
    await listRecentExpenses(client, "v1");
    expect(calls.ledger_entries).toEqual(
      expect.arrayContaining([
        ["eq", "vendor_id", "v1"],
        ["eq", "type", "expense"],
        ["order", "entry_date", { ascending: false }],
        ["limit", 10],
      ]),
    );
  });
});
