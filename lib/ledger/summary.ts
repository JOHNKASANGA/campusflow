import type { SupabaseClient } from "@supabase/supabase-js";

export type Period = "today" | "7d" | "30d" | "all";
export const PERIODS: { key: Period; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "all", label: "All time" },
];

export type LedgerSummary = { sales: number; cogs: number; expenses: number; refunds: number; profit: number };
type Entry = { type: "sale" | "cogs" | "expense" | "refund"; amount_kobo: number };

export function parsePeriod(v: unknown): Period {
  return v === "today" || v === "7d" || v === "30d" || v === "all" ? v : "30d";
}

// First day included in the period, as YYYY-MM-DD (UTC, matching ledger_entries.entry_date). Null = all time.
export function periodStart(period: Period, now: Date = new Date()): string | null {
  if (period === "all") return null;
  const days = period === "today" ? 0 : period === "7d" ? 6 : 29;
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days));
  return d.toISOString().slice(0, 10);
}

// Profit = sales − cost of goods − expenses − refunds. All values in kobo (integers).
export function summarise(entries: Entry[]): LedgerSummary {
  const t = { sale: 0, cogs: 0, expense: 0, refund: 0 };
  for (const e of entries) t[e.type] += e.amount_kobo;
  return {
    sales: t.sale,
    cogs: t.cogs,
    expenses: t.expense,
    refunds: t.refund,
    profit: t.sale - t.cogs - t.expense - t.refund,
  };
}

// The vendor's ledger for a period (RLS limits rows to the logged-in vendor's store).
export async function getLedgerSummary(supabase: SupabaseClient, vendorId: string, period: Period): Promise<LedgerSummary> {
  let q = supabase.from("ledger_entries").select("type, amount_kobo").eq("vendor_id", vendorId).limit(10000);
  const start = periodStart(period);
  if (start) q = q.gte("entry_date", start);
  const { data, error } = await q;
  if (error) {
    console.error("getLedgerSummary failed:", error.code ?? "unknown");
    throw new Error("Could not load figures");
  }
  return summarise((data ?? []) as Entry[]);
}

export type ExpenseRow = { id: string; amount_kobo: number; description: string | null; entry_date: string };

export async function listRecentExpenses(supabase: SupabaseClient, vendorId: string): Promise<ExpenseRow[]> {
  const { data, error } = await supabase
    .from("ledger_entries")
    .select("id, amount_kobo, description, entry_date")
    .eq("vendor_id", vendorId)
    .eq("type", "expense")
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) {
    console.error("listRecentExpenses failed:", error.code ?? "unknown");
    throw new Error("Could not load expenses");
  }
  return (data ?? []) as ExpenseRow[];
}
