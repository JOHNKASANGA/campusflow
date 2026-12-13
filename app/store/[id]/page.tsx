import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getStorefront } from "@/lib/marketplace/storefront";
import { isUuid } from "@/lib/ids";
import { ui } from "@/app/ui/styles";
import { storeUrl, whatsappChatLink } from "@/lib/marketplace/whatsapp";
import { CheckoutForm } from "./checkout-form";

async function StoreContent({ params }: { params: PageProps<"/store/[id]">["params"] }) {
  const { id } = await params;
  const store = isUuid(id) ? await getStorefront(await createClient(), id) : null;
  if (!store) notFound();
  const link = storeUrl(store.id);
  const chat = whatsappChatLink(
    store.whatsapp_number,
    `Hi ${store.store_name}, I found your store on CampusFlow${link ? `: ${link}` : "."}`,
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className={ui.h1}>{store.store_name}</h1>
          <p className={ui.muted}>{store.products.length} product{store.products.length === 1 ? "" : "s"}</p>
        </div>
        {chat && (
          <a href={chat} target="_blank" rel="noopener noreferrer" className={`${ui.buttonGhost} text-sm`}>
            Chat on WhatsApp
          </a>
        )}
      </div>
      {store.products.length === 0 ? (
        <p className={ui.card}>This store has no products yet.</p>
      ) : (
        <CheckoutForm storeId={store.id} products={store.products} />
      )}
    </>
  );
}

export default function StorePage({ params }: PageProps<"/store/[id]">) {
  return (
    <main className={`${ui.page} pb-28`}>
      <Link href="/store" className={`${ui.link} text-sm`}>← All stores</Link>
      <Suspense fallback={<p className={ui.muted}>Loading store…</p>}>
        <StoreContent params={params} />
      </Suspense>
    </main>
  );
}
