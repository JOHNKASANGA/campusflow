import type { SupabaseClient } from "@supabase/supabase-js";

export type Product = {
  id: string;
  name: string;
  price_kobo: number;
  cost_price_kobo: number;
  low_stock_threshold: number;
  active: boolean;
  preorder: boolean;
  preorder_limit: number | null;
  ready_date: string | null;
};
export type ProductWithStock = Product & { stock: number; lowStock: boolean };

// Cost lives in the owner-only product_costs table (embedded via its foreign key).
const COLUMNS =
  "id, name, price_kobo, low_stock_threshold, active, preorder, preorder_limit, ready_date, product_costs(cost_price_kobo)";

type ProductRow = Omit<Product, "cost_price_kobo"> & {
  product_costs: { cost_price_kobo: number } | { cost_price_kobo: number }[] | null;
};

// A product with no cost row counts as cost 0.
function toProduct(row: ProductRow): Product {
  const c = Array.isArray(row.product_costs) ? row.product_costs[0] : row.product_costs;
  const { product_costs: _ignored, ...rest } = row;
  void _ignored;
  return { ...rest, cost_price_kobo: c?.cost_price_kobo ?? 0 };
}

// Stock is never stored: it is the sum of inventory_movements, read from the product_stock view.
export async function getStock(supabase: SupabaseClient, productIds: string[]): Promise<Map<string, number>> {
  if (productIds.length === 0) return new Map();
  const { data, error } = await supabase.from("product_stock").select("product_id, stock").in("product_id", productIds);
  if (error) throw new Error("Could not load stock");
  return new Map((data ?? []).map((r) => [r.product_id as string, Number(r.stock)]));
}

export async function listMyProducts(supabase: SupabaseClient, vendorId: string): Promise<ProductWithStock[]> {
  const { data, error } = await supabase
    .from("products")
    .select(COLUMNS)
    .eq("vendor_id", vendorId)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load products");
  const products = ((data ?? []) as ProductRow[]).map(toProduct);
  const stock = await getStock(supabase, products.map((p) => p.id));
  return products.map((p) => {
    const s = stock.get(p.id) ?? 0;
    return { ...p, stock: s, lowStock: s <= p.low_stock_threshold };
  });
}

// One product, only if it belongs to this vendor's store.
export async function getMyProduct(
  supabase: SupabaseClient,
  vendorId: string,
  productId: string,
): Promise<ProductWithStock | null> {
  const { data, error } = await supabase
    .from("products")
    .select(COLUMNS)
    .eq("id", productId)
    .eq("vendor_id", vendorId)
    .maybeSingle();
  if (error) throw new Error("Could not load product");
  if (!data) return null;
  const p = toProduct(data as ProductRow);
  const s = (await getStock(supabase, [p.id])).get(p.id) ?? 0;
  return { ...p, stock: s, lowStock: s <= p.low_stock_threshold };
}
