import { nairaToKobo } from "./money";
export { isUuid } from "@/lib/ids";

export type ProductInput = {
  name: string;
  priceKobo: number;
  costPriceKobo: number;
  lowStockThreshold: number;
  preorder: boolean;
  preorderLimit: number | null;
  readyDate: string | null; // YYYY-MM-DD
};
type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const MAX_QTY = 100_000;
const MAX_PREORDER = 10_000;
const DAY_MS = 86_400_000;

// Today's date in Lagos as YYYY-MM-DD.
export function lagosDay(now: Date): string {
  return now.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

// Selling price is required; cost price defaults to 0 (vendor may not know it yet).
// Pre-orders: when switched on, a limit (1–10,000 units beyond stock) is required and the
// optional ready date must be from today up to a year ahead (an unchanged saved date may be in
// the past, so an old product can still be edited). When off, both are cleared.
export function validateProduct(
  raw: Record<string, unknown>,
  now: Date = new Date(),
  savedReadyDate: string | null = null,
): Result<ProductInput> {
  const name = str(raw.name).replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) return { ok: false, error: "Product name must be 2–80 characters." };

  const priceKobo = nairaToKobo(str(raw.price));
  if (priceKobo === null || priceKobo < 1) return { ok: false, error: "Enter a valid price, e.g. 1500 or 1500.50." };

  const costRaw = str(raw.costPrice);
  const costPriceKobo = costRaw ? nairaToKobo(costRaw) : 0;
  if (costPriceKobo === null) return { ok: false, error: "Enter a valid cost price, or leave it empty." };

  const lowRaw = str(raw.lowStockThreshold);
  if (lowRaw && !/^\d{1,6}$/.test(lowRaw)) return { ok: false, error: "Low-stock alert must be a whole number from 0." };
  const lowStockThreshold = lowRaw ? Number(lowRaw) : 5;
  if (lowStockThreshold > MAX_QTY) {
    return { ok: false, error: "Low-stock alert must be a whole number from 0." };
  }

  const preorder = raw.preorder === "on" || raw.preorder === "true";
  let preorderLimit: number | null = null;
  let readyDate: string | null = null;
  if (preorder) {
    const limitRaw = str(raw.preorderLimit);
    if (!/^\d{1,5}$/.test(limitRaw) || Number(limitRaw) < 1 || Number(limitRaw) > MAX_PREORDER) {
      return { ok: false, error: "Pre-order limit must be a whole number from 1 to 10,000." };
    }
    preorderLimit = Number(limitRaw);

    const dateRaw = str(raw.readyDate);
    if (dateRaw) {
      const t = Date.parse(`${dateRaw}T00:00:00Z`);
      const today = lagosDay(now);
      const maxDay = new Date(Date.parse(`${today}T00:00:00Z`) + 365 * DAY_MS).toISOString().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateRaw) || Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== dateRaw) {
        return { ok: false, error: "Pick a valid ready date." };
      }
      const unchanged = savedReadyDate !== null && dateRaw === savedReadyDate;
      if (!unchanged && (dateRaw < today || dateRaw > maxDay)) {
        return { ok: false, error: "Ready date must be from today to a year ahead." };
      }
      readyDate = dateRaw;
    }
  }

  return { ok: true, data: { name, priceKobo, costPriceKobo, lowStockThreshold, preorder, preorderLimit, readyDate } };
}

// Restock quantities must be positive; adjustments may be negative but not zero.
export function parseQty(raw: unknown, allowNegative: boolean): number | null {
  const s = str(raw);
  if (!/^-?\d{1,6}$/.test(s)) return null;
  const n = Number(s);
  if (n === 0 || Math.abs(n) > MAX_QTY) return null;
  if (n < 0 && !allowNegative) return null;
  return n;
}
