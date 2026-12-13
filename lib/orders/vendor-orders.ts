import type { SupabaseClient } from "@supabase/supabase-js";

export type VendorOrder = {
  id: string;
  status: "pending" | "paid" | "fulfilled" | "cancelled";
  total_kobo: number;
  created_at: string;
  needs_attention: boolean;
  customer_name: string | null;
  customer_phone: string | null;
  items: { name: string; qty: number }[];
};

type Row = Omit<VendorOrder, "items"> & {
  order_items: { qty: number; products: { name: string } | { name: string }[] | null }[];
};

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

// The store's recent orders that matter to the vendor: paid, delivered, and any flagged order.
// Plain pending/cancelled orders (abandoned checkouts) are left out. RLS limits rows to the owner's store.
export async function listStoreOrders(supabase: SupabaseClient, vendorId: string): Promise<VendorOrder[]> {
  const { data, error } = await supabase
    .from("orders")
    .select("id, status, total_kobo, created_at, needs_attention, customer_name, customer_phone, order_items(qty, products(name))")
    .eq("vendor_id", vendorId)
    .or("status.in.(paid,fulfilled),needs_attention.eq.true")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) {
    console.error("listStoreOrders failed:", error.code ?? "unknown");
    throw new Error("Could not load orders");
  }
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id,
    status: r.status,
    total_kobo: r.total_kobo,
    created_at: r.created_at,
    needs_attention: r.needs_attention,
    customer_name: r.customer_name ?? null,
    customer_phone: r.customer_phone ?? null,
    items: r.order_items.map((i) => ({ name: one(i.products)?.name ?? "Item", qty: i.qty })),
  }));
}
