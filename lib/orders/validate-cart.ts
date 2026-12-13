import { isUuid } from "@/lib/ids";

export type CartItem = { product_id: string; qty: number };
type Result = { ok: true; storeId: string; items: CartItem[] } | { ok: false; error: string };

const MAX_LINES = 50;
const MAX_QTY = 1000;

// Reads the store form: a storeId field plus one "qty_<productId>" field per product.
// Empty or 0 quantities are skipped. Prices are never read from the form;
// the database function takes them from the products table.
export function parseCart(entries: Iterable<[string, FormDataEntryValue]>): Result {
  let storeId = "";
  const items: CartItem[] = [];

  for (const [key, value] of entries) {
    if (key === "storeId") {
      storeId = typeof value === "string" ? value : "";
      continue;
    }
    if (!key.startsWith("qty_")) continue;
    const productId = key.slice(4);
    const raw = typeof value === "string" ? value.trim() : "";
    if (raw === "") continue;
    if (!isUuid(productId) || !/^\d{1,4}$/.test(raw)) return { ok: false, error: "Check the quantities." };
    const qty = Number(raw);
    if (qty === 0) continue;
    if (qty > MAX_QTY) return { ok: false, error: `At most ${MAX_QTY} of one item per order.` };
    items.push({ product_id: productId, qty });
  }

  if (!isUuid(storeId)) return { ok: false, error: "Store not found." };
  if (items.length === 0) return { ok: false, error: "Choose at least one item." };
  if (items.length > MAX_LINES) return { ok: false, error: `At most ${MAX_LINES} different items per order.` };
  return { ok: true, storeId, items };
}

// Maps the short error codes raised by the create_order database function to user text.
const ORDER_ERRORS: Record<string, string> = {
  insufficient_stock: "Not enough stock for one of the items. Reduce the quantity and try again.",
  invalid_items: "One of the items is no longer available. Refresh the page.",
  own_store: "You cannot buy from your own store.",
  store_not_found: "Store not found.",
  total_too_large: "This order is too large. Split it into smaller orders.",
  too_many_pending: "You have 3 unpaid orders. Pay one or wait 15 minutes before starting another.",
  too_many_orders: "You have started 20 orders today. Try again tomorrow.",
};

export function orderErrorMessage(dbMessage: string | undefined): string {
  return (dbMessage && ORDER_ERRORS[dbMessage]) || "Could not create the order. Try again.";
}
