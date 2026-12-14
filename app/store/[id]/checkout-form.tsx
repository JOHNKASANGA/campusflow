"use client";

import { useActionState, useState } from "react";
import { checkout, type CheckoutState } from "@/lib/orders/checkout";
import { formatNaira } from "@/lib/marketplace/money";
import { formatDay, type StorefrontProduct } from "@/lib/marketplace/storefront";
import { badge, ui } from "@/app/ui/styles";

// Show "Only N left" at or below this many units (display only).
const FEW_LEFT = 5;

const step = "h-9 w-9 rounded-ui border border-line text-lg leading-none hover:border-accent disabled:opacity-40";

// Product cards with +/- steppers and a sticky checkout bar. Only ids and quantities are submitted;
// prices are taken from the database when the order is created. The running total is display-only.
export function CheckoutForm({ storeId, products }: { storeId: string; products: StorefrontProduct[] }) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(checkout, {});
  const [qty, setQty] = useState<Record<string, number>>({});

  const set = (id: string, max: number, n: number) => setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(max, n)) }));
  const items = products.reduce((n, p) => n + (qty[p.id] ?? 0), 0);
  const total = products.reduce((sum, p) => sum + (qty[p.id] ?? 0) * p.price_kobo, 0);
  const anyInStock = products.some((p) => p.available > 0);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="storeId" value={storeId} />
      <ul className="flex flex-col gap-3">
        {products.map((p) => {
          const max = Math.min(p.available, 1000);
          const q = qty[p.id] ?? 0;
          return (
            <li key={p.id} className={`${ui.card} flex items-center justify-between gap-4`}>
              <div className="flex flex-col gap-1">
                <span className="font-medium">{p.name}</span>
                <span className="num text-sm text-muted">{formatNaira(p.price_kobo)}</span>
                {p.available === 0 ? (
                  <span className={badge("bad")}>Out of stock</span>
                ) : p.stock <= 0 ? (
                  <span className={badge("warn")}>
                    Pre-order{p.ready_date ? ` · ready ${formatDay(p.ready_date)}` : ""}
                  </span>
                ) : p.stock <= FEW_LEFT ? (
                  <span className={badge("warn")}>Only {p.stock} left</span>
                ) : (
                  <span className={badge("ok")}>In stock</span>
                )}
                {p.preorder && p.stock > 0 && q > p.stock && (
                  <span className="text-xs text-muted">
                    {q - p.stock} on pre-order{p.ready_date ? ` · ready ${formatDay(p.ready_date)}` : ""}
                  </span>
                )}
              </div>
              {p.available > 0 && (
                <div className="flex items-center gap-2">
                  <button type="button" aria-label={`Fewer ${p.name}`} className={step} disabled={q === 0} onClick={() => set(p.id, max, q - 1)}>−</button>
                  <input
                    name={`qty_${p.id}`}
                    inputMode="numeric"
                    aria-label={`Quantity of ${p.name}`}
                    value={q}
                    onChange={(e) => set(p.id, max, Number(e.target.value.replace(/\D/g, "")) || 0)}
                    className="num w-12 rounded-ui border border-line bg-bg py-1.5 text-center"
                  />
                  <button type="button" aria-label={`More ${p.name}`} className={step} disabled={q >= max} onClick={() => set(p.id, max, q + 1)}>+</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {anyInStock && (
      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex flex-col">
            <span className="text-xs text-muted">{items} item{items === 1 ? "" : "s"}</span>
            <span className="num text-lg font-semibold">{formatNaira(total)}</span>
            {state.error && <span className={ui.error}>{state.error}</span>}
            <span className="text-xs text-muted">Your name and phone go to this store for delivery.</span>
          </div>
          <button disabled={pending || items === 0} className={ui.button}>
            {pending ? "Starting payment…" : "Pay with Paystack"}
          </button>
        </div>
      </div>
      )}
    </form>
  );
}
