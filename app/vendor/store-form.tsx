"use client";

import { useActionState } from "react";
import { saveStore, type StoreFormState } from "@/lib/marketplace/actions";
import type { Store } from "@/lib/marketplace/stores";

const input = "border rounded p-2 w-full";

// Shows the stored WhatsApp number in local form (080...) for editing.
function toLocal(n: string | null): string {
  return n ? `0${n.slice(3)}` : "";
}

export function StoreForm({ store }: { store: Store | null }) {
  const [state, action, pending] = useActionState<StoreFormState, FormData>(saveStore, {});

  return (
    <form action={action} className="flex flex-col gap-3">
      <label>Store name<input name="storeName" required minLength={2} maxLength={60} defaultValue={store?.store_name ?? ""} className={input} /></label>
      <label>WhatsApp number (optional)<input name="whatsappNumber" type="tel" placeholder="08012345678" defaultValue={toLocal(store?.whatsapp_number ?? null)} className={input} /></label>
      {state.error && <p className="text-red-700">{state.error}</p>}
      <button disabled={pending} className="border rounded p-2">
        {pending ? "Saving…" : store ? "Save changes" : "Create store"}
      </button>
    </form>
  );
}
