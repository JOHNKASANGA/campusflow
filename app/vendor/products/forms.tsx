"use client";

import { useActionState } from "react";
import {
  adjustStock,
  createProduct,
  restock,
  setProductActive,
  updateProduct,
  type ProductFormState,
} from "@/lib/marketplace/product-actions";
import { koboToInput } from "@/lib/marketplace/money";
import type { Product } from "@/lib/marketplace/products";

const input = "border rounded p-2 w-full";

// Add (no product) or edit (with product) form. Prices are typed in naira.
export function ProductForm({ product }: { product?: Product }) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(
    product ? updateProduct : createProduct,
    {},
  );
  return (
    <form action={action} className="flex flex-col gap-3">
      {product && <input type="hidden" name="id" value={product.id} />}
      <label>Name<input name="name" required minLength={2} maxLength={80} defaultValue={product?.name} className={input} /></label>
      <label>Selling price (₦)<input name="price" inputMode="decimal" required placeholder="1500" defaultValue={product ? koboToInput(product.price_kobo) : ""} className={input} /></label>
      <label>Cost price (₦, optional)<input name="costPrice" inputMode="decimal" placeholder="1000" defaultValue={product ? koboToInput(product.cost_price_kobo) : ""} className={input} /></label>
      <label>Low-stock alert at<input name="lowStockThreshold" inputMode="numeric" placeholder="5" defaultValue={product?.low_stock_threshold ?? ""} className={input} /></label>
      {state.error && <p className="text-red-700">{state.error}</p>}
      <button disabled={pending} className="border rounded p-2">{pending ? "Saving…" : product ? "Save changes" : "Add product"}</button>
    </form>
  );
}

// Restock (positive only) or adjust (+/-) a product's stock.
export function QtyForm({ productId, mode }: { productId: string; mode: "restock" | "adjust" }) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(
    mode === "restock" ? restock : adjustStock,
    {},
  );
  return (
    <form action={action} className="flex gap-2 items-center flex-wrap">
      <input type="hidden" name="id" value={productId} />
      <input name="qty" inputMode="numeric" required placeholder={mode === "restock" ? "Qty" : "e.g. -2"} className="border rounded p-1 w-20" />
      <button disabled={pending} className="border rounded px-2 py-1">{mode === "restock" ? "Restock" : "Adjust"}</button>
      {state.error && <span className="text-red-700">{state.error}</span>}
    </form>
  );
}

// Hide from / show in the shop.
export function ActiveToggle({ productId, active }: { productId: string; active: boolean }) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(setProductActive, {});
  return (
    <form action={action} className="flex gap-2 items-center flex-wrap">
      <input type="hidden" name="id" value={productId} />
      <input type="hidden" name="active" value={active ? "false" : "true"} />
      <button disabled={pending} className="border rounded p-2">{active ? "Hide from shop" : "Show in shop"}</button>
      {state.error && <span className="text-red-700">{state.error}</span>}
    </form>
  );
}
