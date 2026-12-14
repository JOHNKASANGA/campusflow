import Link from "next/link";
import { Suspense } from "react";
import { requireVendor } from "@/lib/auth/session";
import { getMyStore } from "@/lib/marketplace/stores";
import { listMyProducts } from "@/lib/marketplace/products";
import { formatNaira } from "@/lib/marketplace/money";
import { badge, ui } from "@/app/ui/styles";
import { ProductForm, QtyForm } from "./forms";

async function ProductsContent() {
  const { supabase, user } = await requireVendor();
  const store = await getMyStore(supabase, user.id);
  if (!store) {
    return <p className={ui.card}>Create your store first on the <Link href="/vendor" className={ui.link}>dashboard</Link>.</p>;
  }
  const products = await listMyProducts(supabase, store.id);
  const low = products.filter((p) => p.active && p.lowStock).length;

  return (
    <>
      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className={ui.h2}>Your products</h2>
          {low > 0 && <span className={badge("warn")}>{low} running low</span>}
        </div>
        {products.length === 0 && <p className={`${ui.card} ${ui.muted}`}>No products yet. Add your first one below.</p>}
        <ul className="flex flex-col gap-3">
          {products.map((p) => (
            <li key={p.id} className={`${ui.card} flex flex-col gap-3`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <Link href={`/vendor/products/${p.id}`} className="font-semibold hover:text-accent">{p.name}</Link>
                  <span className="num text-sm text-muted">
                    {formatNaira(p.price_kobo)} · {p.cost_price_kobo > 0 ? `cost ${formatNaira(p.cost_price_kobo)}` : "no cost set"}
                  </span>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="num text-lg font-semibold">{p.stock}</span>
                  {!p.active ? (
                    <span className={badge("neutral")}>Hidden</span>
                  ) : p.stock < 0 ? (
                    <span className={badge("warn")}>Owed {-p.stock}</span>
                  ) : p.stock === 0 ? (
                    <span className={badge(p.preorder ? "warn" : "bad")}>{p.preorder ? "Pre-order" : "Out"}</span>
                  ) : p.lowStock ? (
                    <span className={badge("warn")}>Low</span>
                  ) : (
                    <span className={badge("ok")}>In stock</span>
                  )}
                </div>
              </div>
              <QtyForm productId={p.id} mode="restock" />
            </li>
          ))}
        </ul>
      </section>
      <section className={`${ui.card} flex flex-col gap-4`}>
        <h2 className={ui.h2}>Add a product</h2>
        <ProductForm />
      </section>
    </>
  );
}

export default function ProductsPage() {
  return (
    <main className={ui.page}>
      <div className="flex items-baseline justify-between">
        <h1 className={ui.h1}>Products &amp; stock</h1>
        <Link href="/vendor" className={`${ui.link} text-sm`}>Dashboard</Link>
      </div>
      <Suspense fallback={<p className={ui.muted}>Loading products…</p>}>
        <ProductsContent />
      </Suspense>
    </main>
  );
}
