import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { requireVendor } from "@/lib/auth/session";
import { getMyStore } from "@/lib/marketplace/stores";
import { getMyProduct } from "@/lib/marketplace/products";
import { isUuid } from "@/lib/marketplace/validate-product";
import { ActiveToggle, ProductForm, QtyForm } from "../forms";

async function EditContent({ params }: { params: PageProps<"/vendor/products/[id]">["params"] }) {
  const { id } = await params;
  const { supabase, user } = await requireVendor();
  const store = await getMyStore(supabase, user.id);
  if (!store) redirect("/vendor");
  const product = isUuid(id) ? await getMyProduct(supabase, store.id, id) : null;
  if (!product) notFound();

  return (
    <>
      <p>
        Stock: {product.stock}
        {product.lowStock && <span className="text-red-700"> · Low stock</span>}
      </p>
      <ProductForm product={product} />
      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Correct stock count</h2>
        <p>Use a negative number for spoilage or losses, positive for found items.</p>
        <QtyForm productId={product.id} mode="adjust" />
      </section>
      <ActiveToggle productId={product.id} active={product.active} />
    </>
  );
}

export default function EditProductPage({ params }: PageProps<"/vendor/products/[id]">) {
  return (
    <main className="max-w-xl mx-auto p-6 flex flex-col gap-4">
      <div className="flex justify-between">
        <h1 className="text-xl">Edit product</h1>
        <Link href="/vendor/products" className="underline">All products</Link>
      </div>
      <Suspense fallback={<p>Loading…</p>}>
        <EditContent params={params} />
      </Suspense>
    </main>
  );
}
