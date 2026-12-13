"use client";

import { useActionState } from "react";
import { checkout, type CheckoutState } from "@/lib/orders/checkout";
import { formatNaira } from "@/lib/marketplace/money";
import type { StorefrontProduct } from "@/lib/marketplace/storefront";

// Product list with a quantity box per in-stock item. Only ids and quantities are submitted;
// prices are taken from the database when the order is created.
export function CheckoutForm({ storeId, products }: { storeId: string; products: StorefrontProduct[] }) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(checkout, {});
  const anyInStock = products.some((p) => p.stock > 0);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="storeId" value={storeId} />
      <ul className="flex flex-col gap-3">
        {products.map((p) => (
          <li key={p.id} className="border rounded p-3 flex justify-between items-center gap-2 flex-wrap">
            <span>{p.name}</span>
            <span>{formatNaira(p.price_kobo)}</span>
            {p.stock > 0 ? (
              <label className="flex items-center gap-2">
                <span>{p.stock} in stock · Qty</span>
                <input
                  name={`qty_${p.id}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={Math.min(p.stock, 1000)}
                  defaultValue={0}
                  className="border rounded p-1 w-16"
                />
              </label>
            ) : (
              <span className="text-red-700">Out of stock</span>
            )}
          </li>
        ))}
      </ul>
      {state.error && <p className="text-red-700">{state.error}</p>}
      {anyInStock && (
        <button disabled={pending} className="border rounded p-2">{pending ? "Starting payment…" : "Checkout with Paystack"}</button>
      )}
    </form>
  );
}
