import { nairaToKobo } from "@/lib/marketplace/money";

export type ExpenseInput = { amountKobo: number; description: string; entryDate: string };
type Result = { ok: true; data: ExpenseInput } | { ok: false; error: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Amount in naira (₦0.01–₦10,000,000), what it was for (2–200 chars), and a date that is
// a real calendar date within the last year and not in the future (UTC, one day of slack).
export function validateExpense(raw: Record<string, unknown>, now: Date = new Date()): Result {
  const amountKobo = nairaToKobo(typeof raw.amount === "string" ? raw.amount : "");
  if (amountKobo === null || amountKobo < 1) return { ok: false, error: "Enter an amount, e.g. 2500." };

  const description = typeof raw.description === "string" ? raw.description.trim().replace(/\s+/g, " ") : "";
  if (description.length < 2 || description.length > 200) {
    return { ok: false, error: "Say what it was for (2–200 characters)." };
  }

  const entryDate = typeof raw.entryDate === "string" ? raw.entryDate : "";
  const d = new Date(`${entryDate}T00:00:00Z`);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (!DATE_RE.test(entryDate) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== entryDate) {
    return { ok: false, error: "Pick a valid date." };
  }
  if (d.getTime() > today + 86_400_000 || d.getTime() < today - 366 * 86_400_000) {
    return { ok: false, error: "Date must be within the last year and not in the future." };
  }
  return { ok: true, data: { amountKobo, description, entryDate } };
}
