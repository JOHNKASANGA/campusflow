import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { listStores } from "@/lib/marketplace/storefront";
import { ui } from "@/app/ui/styles";

async function StoreList() {
  const stores = await listStores(await createClient());
  if (stores.length === 0) {
    return (
      <div className={`${ui.card} flex flex-col gap-3`}>
        <p>No stores yet.</p>
        <Link href="/signup" className={ui.link}>Be the first to open one →</Link>
      </div>
    );
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {stores.map((s) => (
        <li key={s.id}>
          <Link href={`/store/${s.id}`} className={`${ui.card} flex items-center justify-between gap-3 hover:border-accent`}>
            <span className="font-medium">{s.store_name}</span>
            <span className="text-accent" aria-hidden>→</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function StoresPage() {
  return (
    <main className={ui.page}>
      <div className="flex flex-col gap-1">
        <h1 className={ui.h1}>Campus stores</h1>
        <p className={ui.muted}>Pick a store, choose quantities, pay with Paystack.</p>
      </div>
      <Suspense fallback={<p className={ui.muted}>Loading stores…</p>}>
        <StoreList />
      </Suspense>
    </main>
  );
}
