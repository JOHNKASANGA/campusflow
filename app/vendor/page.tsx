import Link from "next/link";
import { Suspense } from "react";
import { requireVendor } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/actions";
import { getMyStore } from "@/lib/marketplace/stores";
import { StoreForm } from "./store-form";

// Reads the session cookie at request time, so it sits inside <Suspense> (Cache Components is on).
async function VendorContent() {
  const { supabase, user, profile } = await requireVendor();
  const store = await getMyStore(supabase, user.id);

  return (
    <>
      <p>Logged in as {profile.full_name ?? "vendor"}.</p>
      <h2 className="text-lg">{store ? store.store_name : "Create your store"}</h2>
      <StoreForm store={store} />
      {store && <Link href="/vendor/products" className="underline">Manage products and stock</Link>}
    </>
  );
}

export default function VendorHome() {
  return (
    <main className="max-w-xl mx-auto p-6 flex flex-col gap-4">
      <h1 className="text-xl">Vendor dashboard</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <VendorContent />
      </Suspense>
      <form action={signOut}>
        <button className="border rounded p-2">Log out</button>
      </form>
    </main>
  );
}
