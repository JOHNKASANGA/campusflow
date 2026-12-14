"use server";

import { redirect } from "next/navigation";
import { requireVendor } from "@/lib/auth/session";
import { getMyStore } from "./stores";
import { getMyProduct } from "./products";
import { isUuid, parseQty, validateProduct } from "./validate-product";

export type ProductFormState = { error?: string };

const GENERIC = "Could not save. Try again.";

// Every action starts here: must be a vendor with a store. The store id comes from the
// session, never from the form, so a vendor can only ever act on their own store.
async function vendorStore() {
  const { supabase, user } = await requireVendor();
  const store = await getMyStore(supabase, user.id);
  if (!store) redirect("/vendor");
  return { supabase, storeId: store.id };
}

export async function createProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const { supabase, storeId } = await vendorStore();
  const parsed = validateProduct(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };

  const d = parsed.data;
  const { data, error } = await supabase
    .from("products")
    .insert({
      vendor_id: storeId,
      name: d.name,
      price_kobo: d.priceKobo,
      low_stock_threshold: d.lowStockThreshold,
      preorder: d.preorder,
      preorder_limit: d.preorderLimit,
      ready_date: d.readyDate,
    })
    .select("id")
    .single();
  if (error || !data) return { error: GENERIC };

  // Cost goes to the owner-only table. If it fails the product still exists, with cost 0.
  const { error: costError } = await supabase
    .from("product_costs")
    .insert({ product_id: data.id, cost_price_kobo: d.costPriceKobo });
  if (costError) return { error: "Product added, but the cost price was not saved. Edit the product to set it." };
  redirect("/vendor/products");
}

export async function updateProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const { supabase, storeId } = await vendorStore();
  const id = formData.get("id");
  const existing = isUuid(id) ? await getMyProduct(supabase, storeId, id) : null;
  if (!existing) return { error: "Product not found." };
  const parsed = validateProduct(Object.fromEntries(formData), new Date(), existing.ready_date);
  if (!parsed.ok) return { error: parsed.error };

  const d = parsed.data;
  const { error } = await supabase
    .from("products")
    .update({
      name: d.name,
      price_kobo: d.priceKobo,
      low_stock_threshold: d.lowStockThreshold,
      preorder: d.preorder,
      preorder_limit: d.preorderLimit,
      ready_date: d.readyDate,
    })
    .eq("id", id)
    .eq("vendor_id", storeId);
  if (error) return { error: GENERIC };

  const { error: costError } = await supabase
    .from("product_costs")
    .upsert({ product_id: id, cost_price_kobo: d.costPriceKobo }, { onConflict: "product_id" });
  if (costError) return { error: GENERIC };
  redirect(`/vendor/products/${id}`);
}

// Hide/show a product in the shop. Products are never deleted, so past orders keep their link.
export async function setProductActive(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const { supabase, storeId } = await vendorStore();
  const id = formData.get("id");
  if (!isUuid(id)) return { error: "Product not found." };
  const active = formData.get("active") === "true";
  const { error } = await supabase.from("products").update({ active }).eq("id", id).eq("vendor_id", storeId);
  if (error) return { error: GENERIC };
  redirect("/vendor/products");
}

// Adds stock (reason 'restock'). Quantity must be positive.
export async function restock(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const { supabase, storeId } = await vendorStore();
  const id = formData.get("id");
  const qty = parseQty(formData.get("qty"), false);
  if (qty === null) return { error: "Enter a quantity from 1." };
  if (!isUuid(id) || !(await getMyProduct(supabase, storeId, id))) return { error: "Product not found." };

  const { error } = await supabase.from("inventory_movements").insert({ product_id: id, qty_change: qty, reason: "restock" });
  if (error) return { error: GENERIC };
  redirect("/vendor/products");
}

// Corrects a stock count (reason 'adjustment'), e.g. after spoilage or a recount.
// A reduction is refused if it would take stock below zero (or while units are owed on
// pre-order); an increase is always allowed and pays back owed units first.
export async function adjustStock(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const { supabase, storeId } = await vendorStore();
  const id = formData.get("id");
  const qty = parseQty(formData.get("qty"), true);
  if (qty === null) return { error: "Enter a non-zero whole number, e.g. -2 or 3." };
  const product = isUuid(id) ? await getMyProduct(supabase, storeId, id) : null;
  if (!product) return { error: "Product not found." };
  if (product.stock < 0 && qty < 0) {
    return { error: `${-product.stock} units are owed. Restock instead of reducing stock.` };
  }
  if (qty < 0 && product.stock + qty < 0) return { error: `Stock is ${product.stock}; it cannot go below zero.` };

  const { error } = await supabase
    .from("inventory_movements")
    .insert({ product_id: product.id, qty_change: qty, reason: "adjustment" });
  // The DB trigger also refuses negative stock (catches a sale landing between the check and the insert).
  if (error?.message === "negative_stock") return { error: "Stock changed and this would take it below zero. Reload and try again." };
  if (error) return { error: GENERIC };
  redirect(`/vendor/products/${product.id}`);
}
