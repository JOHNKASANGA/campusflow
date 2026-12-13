import Link from "next/link";
import { Suspense } from "react";
import { requireVendor } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/actions";
import { getMyStore } from "@/lib/marketplace/stores";
import { ui } from "@/app/ui/styles";
import { StoreForm } from "./store-form";

// Reads the session cookie at request time, so it sits inside <Suspense> (Cache Components is on).
async function VendorContent() {
  const { supabase, user, profile } = await requireVendor();
  const store = await getMyStore(supabase, user.id);

  return (
    <>
      <div className="flex flex-col gap-1">
        <p className={ui.muted}>Signed in as {profile.full_name ?? "vendor"}</p>
        <h1 className={ui.h1}>{store ? store.store_name : "Set up your store"}</h1>
      </div>
      {store && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/vendor/products" className={`${ui.card} flex flex-col gap-1 hover:border-accent`}>
            <span className="font-semibold">Products &amp; stock</span>
            <span className={ui.muted}>Add products, restock, see what is running low</span>
          </Link>
          <Link href={`/store/${store.id}`} className={`${ui.card} flex flex-col gap-1 hover:border-accent`}>
            <span className="font-semibold">View your shop</span>
            <span className={ui.muted}>What customers see</span>
          </Link>
        </div>
      )}
      <section className={`${ui.card} flex flex-col gap-4`}>
        <h2 className={ui.h2}>{store ? "Store details" : "Name your store to start selling"}</h2>
        <StoreForm store={store} />
      </section>
    </>
  );
}

export default function VendorHome() {
  return (
    <main className={ui.page}>
      <Suspense fallback={<p className={ui.muted}>Loading dashboard…</p>}>
        <VendorContent />
      </Suspense>
      <form action={signOut}>
        <button className={ui.buttonGhost}>Log out</button>
      </form>
    </main>
  );
}
