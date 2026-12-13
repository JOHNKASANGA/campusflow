import type { SupabaseClient } from "@supabase/supabase-js";

export type OrderView = {
  id: string;
  status: "pending" | "paid" | "fulfilled" | "cancelled";
  total_kobo: number;
  created_at: string;
  store_name: string;
  store_whatsapp: string | null;
  items: { name: string; qty: number; unit_price_kobo: number }[];
};

type Row = {
  id: string;
  status: OrderView["status"];
  total_kobo: number;
  created_at: string;
  vendors: { store_name: string; whatsapp_number: string | null } | { store_name: string; whatsapp_number: string | null }[] | null;
  order_items: { qty: number; unit_price_kobo: number; products: { name: string } | { name: string }[] | null }[];
};

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

// One order, visible only to its customer or the store's vendor (RLS). Null if not visible.
export async function getOrder(supabase: SupabaseClient, orderId: string): Promise<OrderView | null> {
  const { data, error } = await supabase
    .from("orders")
    .select("id, status, total_kobo, created_at, vendors(store_name, whatsapp_number), order_items(qty, unit_price_kobo, products(name))")
    .eq("id", orderId)
    .maybeSingle();
  if (error) {
    console.error("getOrder failed:", error.code ?? "unknown");
    throw new Error("Could not load order");
  }
  if (!data) return null;
  const row = data as unknown as Row;
  return {
    id: row.id,
    status: row.status,
    total_kobo: row.total_kobo,
    created_at: row.created_at,
    store_name: one(row.vendors)?.store_name ?? "",
    store_whatsapp: one(row.vendors)?.whatsapp_number ?? null,
    items: row.order_items.map((i) => ({
      name: one(i.products)?.name ?? "Item",
      qty: i.qty,
      unit_price_kobo: i.unit_price_kobo,
    })),
  };
}
