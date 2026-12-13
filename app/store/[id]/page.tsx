import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getStorefront } from "@/lib/marketplace/storefront";
import { isUuid } from "@/lib/ids";
import { CheckoutForm } from "./checkout-form";

async function StoreContent({ params }: { params: PageProps<"/store/[id]">["params"] }) {
  const { id } = await params;
  const store = isUuid(id) ? await getStorefront(await createClient(), id) : null;
  if (!store) notFound();

  return (
    <>
      <h1 className="text-xl">{store.store_name}</h1>
      {store.products.length === 0 ? <p>No products yet.</p> : <CheckoutForm storeId={store.id} products={store.products} />}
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
