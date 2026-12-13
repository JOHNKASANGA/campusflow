"use client";

import { useActionState } from "react";
import { addExpense, type ExpenseFormState } from "@/lib/ledger/actions";
import { markDelivered, type FulfilState } from "@/lib/orders/vendor-actions";
import { ui } from "@/app/ui/styles";

export function ExpenseForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState<ExpenseFormState, FormData>(addExpense, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <label className={ui.label}>Amount (₦)<input name="amount" inputMode="decimal" required placeholder="2500" className={`${ui.input} num`} /></label>
        <label className={ui.label}>Date<input name="entryDate" type="date" required defaultValue={today} className={ui.input} /></label>
      </div>
      <label className={ui.label}>What was it for?<input name="description" required minLength={2} maxLength={200} placeholder="Packaging, transport, gas…" className={ui.input} /></label>
      {state.error && <p className={ui.error}>{state.error}</p>}
      <button disabled={pending} className={`${ui.buttonGhost} self-start`}>{pending ? "Saving…" : "Add expense"}</button>
    </form>
  );
}

export function DeliveredButton({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState<FulfilState, FormData>(markDelivered, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="orderId" value={orderId} />
      <button disabled={pending} className={`${ui.buttonGhost} py-1.5 text-sm`}>{pending ? "Saving…" : "Mark delivered"}</button>
      {state.error && <span className={ui.error}>{state.error}</span>}
    </form>
  );
}
