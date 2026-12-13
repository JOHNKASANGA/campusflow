import Link from "next/link";
import { Suspense } from "react";
import { requireVendor } from "@/lib/auth/session";
import { getMyStore } from "@/lib/marketplace/stores";
import { listMyProducts } from "@/lib/marketplace/products";
import { formatNaira } from "@/lib/marketplace/money";
import { ProductForm, QtyForm } from "./forms";

async function ProductsContent() {
  const { supabase, user } = await requireVendor();
  const store = await getMyStore(supabase, user.id);
  if (!store) {
    return <p>Create your store first on the <Link href="/vendor" className="underline">dashboard</Link>.</p>;
  }
  const products = await listMyProducts(supabase, store.id);

  return (
    <>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Add a product</h2>
        <ProductForm />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg">Your products</h2>
        {products.length === 0 && <p>No products yet.</p>}
        <ul className="flex flex-col gap-3">
          {products.map((p) => (
            <li key={p.id} className="border rounded p-3 flex flex-col gap-2">
              <div className="flex justify-between gap-2 flex-wrap">
                <Link href={`/vendor/products/${p.id}`} className="underline">{p.name}</Link>
                <span>{formatNaira(p.price_kobo)}</span>
              </div>
              <div className="flex gap-3 flex-wrap">
                <span>Stock: {p.stock}</span>
                {p.lowStock && <span className="text-red-700">Low stock</span>}
                {!p.active && <span>Hidden from shop</span>}
              </div>
              <QtyForm productId={p.id} mode="restock" />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default function ProductsPage() {
  return (
    <main className="max-w-xl mx-auto p-6 flex flex-col gap-6">
      <div className="flex justify-between">
        <h1 className="text-xl">Products</h1>
        <Link href="/vendor" className="underline">Dashboard</Link>
      </div>
      <Suspense fallback={<p>Loading…</p>}>
        <ProductsContent />
      </Suspense>
    </main>
  );
}
