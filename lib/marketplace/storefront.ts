import { lagosDay } from "./validate-product";
import type { SupabaseClient } from "@supabase/supabase-js";

export type StoreSummary = { id: string; store_name: string };
export type StorefrontProduct = {
  id: string;
  name: string;
  price_kobo: number;
  preorder: boolean;
  preorder_limit: number | null;
  ready_date: string | null;
  stock: number; // negative = units already owed on pre-order
  available: number; // what a customer may order now: stock + pre-order allowance, never below 0
};
export type Storefront = {
  id: string;
  store_name: string;
  whatsapp_number: string | null;
  products: StorefrontProduct[];
};

// Public list of stores, newest first. Only public columns are selected.
export async function listStores(supabase: SupabaseClient): Promise<StoreSummary[]> {
  const { data, error } = await supabase
    .from("vendors")
    .select("id, store_name")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error("Could not load stores");
  return data ?? [];
}

// Stock numbers for active products via the storefront_stock function
// (movements themselves are private to the vendor).
async function storefrontStock(supabase: SupabaseClient, ids: string[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase.rpc("storefront_stock", { product_ids: ids });
  if (error) throw new Error("Could not load stock");
  return new Map(((data ?? []) as { product_id: string; stock: number | string }[]).map((r) => [r.product_id, Number(r.stock)]));
}

// One store with its active products and stock, or null if the store does not exist.
export async function getStorefront(supabase: SupabaseClient, storeId: string): Promise<Storefront | null> {
  const { data: store, error } = await supabase
    .from("vendors")
    .select("id, store_name, whatsapp_number")
    .eq("id", storeId)
    .maybeSingle();
  if (error) throw new Error("Could not load store");
  if (!store) return null;

  const { data: rows, error: pErr } = await supabase
    .from("products")
    .select("id, name, price_kobo, preorder, preorder_limit, ready_date")
    .eq("vendor_id", storeId)
    .eq("active", true)
    .order("name")
    .limit(500); // storefront_stock accepts at most 500 ids
  if (pErr) throw new Error("Could not load products");

  const products = (rows ?? []) as Omit<StorefrontProduct, "stock" | "available">[];
  const stock = await storefrontStock(supabase, products.map((p) => p.id));
  return {
    ...store,
    products: products.map((p) => {
      const s = stock.get(p.id) ?? 0;
      const readyDate = p.ready_date && p.ready_date >= lagosDay(new Date()) ? p.ready_date : null; // hide past dates
      return { ...p, ready_date: readyDate, stock: s, available: availableToOrder(s, p.preorder, p.preorder_limit) };
    }),
  };
}

// Units a customer may order: stock plus the pre-order allowance when pre-orders are on.
// (The database applies the same rule, minus units held by unpaid orders, at checkout.)
export function availableToOrder(stock: number, preorder: boolean, limit: number | null): number {
  return Math.max(0, stock + (preorder ? (limit ?? 0) : 0));
}

// "18 Dec" from a YYYY-MM-DD date.
export function formatDay(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "UTC" });
}
