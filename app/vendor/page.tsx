import { Suspense } from "react";
import { requireVendor } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/actions";

// Reads the session cookie at request time, so it sits inside <Suspense> (Cache Components is on).
async function VendorContent() {
  const { profile } = await requireVendor();
  return <p>Logged in as {profile.full_name ?? "vendor"}.</p>;
}

// Placeholder vendor home; store setup arrives in slice 3.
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
