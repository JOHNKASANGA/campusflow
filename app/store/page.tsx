import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { listStores } from "@/lib/marketplace/storefront";

async function StoreList() {
  const stores = await listStores(await createClient());
  if (stores.length === 0) return <p>No stores yet.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {stores.map((s) => (
        <li key={s.id}>
          <Link href={`/store/${s.id}`} className="underline">{s.store_name}</Link>
        </li>
      ))}
    </ul>
  );
}

export default function StoresPage() {
  return (
    <main className="max-w-xl mx-auto p-6 flex flex-col gap-4">
      <div className="flex justify-between">
        <h1 className="text-xl">Campus stores</h1>
        <Link href="/" className="underline">Home</Link>
      </div>
      <Suspense fallback={<p>Loading…</p>}>
        <StoreList />
      </Suspense>
    </main>
  );
}
