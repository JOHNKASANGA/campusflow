"use client";

import { useActionState } from "react";
import { saveStore, type StoreFormState } from "@/lib/marketplace/actions";
import type { Store } from "@/lib/marketplace/stores";
import { ui } from "@/app/ui/styles";

// Shows the stored WhatsApp number in local form (080...) for editing.
function toLocal(n: string | null): string {
  return n ? `0${n.slice(3)}` : "";
}

export function StoreForm({ store }: { store: Store | null }) {
  const [state, action, pending] = useActionState<StoreFormState, FormData>(saveStore, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <label className={ui.label}>Store name<input name="storeName" required minLength={2} maxLength={60} defaultValue={store?.store_name ?? ""} className={ui.input} /></label>
      <label className={ui.label}>WhatsApp number (optional)<input name="whatsappNumber" type="tel" placeholder="08012345678" defaultValue={toLocal(store?.whatsapp_number ?? null)} className={ui.input} /></label>
      {state.error && <p className={ui.error}>{state.error}</p>}
      <button disabled={pending} className={`${ui.button} self-start`}>
        {pending ? "Saving…" : store ? "Save changes" : "Create store"}
      </button>
    </form>
  );
}
