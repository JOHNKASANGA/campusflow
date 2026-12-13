import { nairaToKobo } from "./money";

export type ProductInput = {
  name: string;
  priceKobo: number;
  costPriceKobo: number;
  lowStockThreshold: number;
};
type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_QTY = 100_000;

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

// Selling price is required; cost price defaults to 0 (vendor may not know it yet).
export function validateProduct(raw: Record<string, unknown>): Result<ProductInput> {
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

  return { ok: true, data: { name, priceKobo, costPriceKobo, lowStockThreshold } };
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
