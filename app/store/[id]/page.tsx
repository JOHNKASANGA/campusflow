import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getStorefront } from "@/lib/marketplace/storefront";
import { formatNaira } from "@/lib/marketplace/money";
import { isUuid } from "@/lib/marketplace/validate-product";

async function StoreContent({ params }: { params: PageProps<"/store/[id]">["params"] }) {
  const { id } = await params;
  const store = isUuid(id) ? await getStorefront(await createClient(), id) : null;
  if (!store) notFound();

  return (
    <>
      <h1 className="text-xl">{store.store_name}</h1>
      {store.products.length === 0 && <p>No products yet.</p>}
      <ul className="flex flex-col gap-3">
        {store.products.map((p) => (
          <li key={p.id} className="border rounded p-3 flex justify-between gap-2 flex-wrap">
            <span>{p.name}</span>
            <span>{formatNaira(p.price_kobo)}</span>
            <span className={p.stock > 0 ? "" : "text-red-700"}>{p.stock > 0 ? `${p.stock} in stock` : "Out of stock"}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function StorePage({ params }: PageProps<"/store/[id]">) {
  return (
    <main className="max-w-xl mx-auto p-6 flex flex-col gap-4">
      <Link href="/store" className="underline">All stores</Link>
      <Suspense fallback={<p>Loading…</p>}>
        <StoreContent params={params} />
      </Suspense>
    </main>
  );
}
