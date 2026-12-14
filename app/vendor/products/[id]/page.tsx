import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { requireVendor } from "@/lib/auth/session";
import { getMyStore } from "@/lib/marketplace/stores";
import { getMyProduct } from "@/lib/marketplace/products";
import { isUuid } from "@/lib/ids";
import { badge, ui } from "@/app/ui/styles";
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
      <div className="flex items-start justify-between gap-4">
        <h1 className={ui.h1}>{product.name}</h1>
        <div className="flex flex-col items-end gap-1">
          <span className="num text-2xl font-semibold">{product.stock}</span>
          <span className={badge(product.stock < 0 ? "warn" : product.stock === 0 ? "bad" : product.lowStock ? "warn" : "ok")}>
            {product.stock < 0
              ? `Owed ${-product.stock}`
              : product.stock === 0
                ? "Out of stock"
                : product.lowStock
                  ? "Low stock"
                  : "In stock"}
          </span>
        </div>
      </div>
      <section className={`${ui.card} flex flex-col gap-4`}>
        <h2 className={ui.h2}>Details</h2>
        <ProductForm product={product} />
      </section>
      <section className={`${ui.card} flex flex-col gap-3`}>
        <h2 className={ui.h2}>Correct stock count</h2>
        <p className={ui.muted}>Negative for spoilage or losses, positive for items found in a recount.</p>
        <QtyForm productId={product.id} mode="adjust" />
      </section>
      <ActiveToggle productId={product.id} active={product.active} />
    </>
  );
}

export default function EditProductPage({ params }: PageProps<"/vendor/products/[id]">) {
  return (
    <main className={ui.page}>
      <Link href="/vendor/products" className={`${ui.link} text-sm`}>← All products</Link>
      <Suspense fallback={<p className={ui.muted}>Loading product…</p>}>
        <EditContent params={params} />
      </Suspense>
    </main>
  );
}
