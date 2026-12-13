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
import { ui } from "@/app/ui/styles";

// Add (no product) or edit (with product) form. Prices are typed in naira.
export function ProductForm({ product }: { product?: Product }) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(
    product ? updateProduct : createProduct,
    {},
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      {product && <input type="hidden" name="id" value={product.id} />}
      <label className={ui.label}>Name<input name="name" required minLength={2} maxLength={80} defaultValue={product?.name} className={ui.input} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className={ui.label}>Selling price (₦)<input name="price" inputMode="decimal" required placeholder="1500" defaultValue={product ? koboToInput(product.price_kobo) : ""} className={`${ui.input} num`} /></label>
        <label className={ui.label}>Cost price (₦)<input name="costPrice" inputMode="decimal" placeholder="1000" defaultValue={product ? koboToInput(product.cost_price_kobo) : ""} className={`${ui.input} num`} /></label>
      </div>
      <label className={ui.label}>Warn me when stock falls to<input name="lowStockThreshold" inputMode="numeric" placeholder="5" defaultValue={product?.low_stock_threshold ?? ""} className={`${ui.input} num`} /></label>
      {state.error && <p className={ui.error}>{state.error}</p>}
      <button disabled={pending} className={`${ui.button} self-start`}>{pending ? "Saving…" : product ? "Save changes" : "Add product"}</button>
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
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={productId} />
      <input
        name="qty"
        inputMode="numeric"
        required
        aria-label={mode === "restock" ? "Quantity to add" : "Adjustment"}
        placeholder={mode === "restock" ? "Qty" : "e.g. -2"}
        className={`${ui.input} num w-24 py-1.5`}
      />
      <button disabled={pending} className={`${ui.buttonGhost} py-1.5`}>{mode === "restock" ? "Add stock" : "Adjust"}</button>
      {state.error && <span className={ui.error}>{state.error}</span>}
    </form>
  );
}

// Hide from / show in the shop.
export function ActiveToggle({ productId, active }: { productId: string; active: boolean }) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(setProductActive, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={productId} />
      <input type="hidden" name="active" value={active ? "false" : "true"} />
      <button disabled={pending} className={ui.buttonGhost}>{active ? "Hide from shop" : "Show in shop"}</button>
      {state.error && <span className={ui.error}>{state.error}</span>}
    </form>
  );
}
