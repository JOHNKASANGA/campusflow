"use client";

import { useActionState } from "react";
import { signUp, type FormState } from "@/lib/auth/actions";
import { ui } from "@/app/ui/styles";

export function SignupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, {});

  if (state.message) {
    return <p className={`${ui.card} ${ui.success}`}>{state.message}</p>;
  }

  return (
    <form action={action} className={`${ui.card} flex flex-col gap-4`}>
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="mb-2 text-sm text-muted">I want to</legend>
        <label className="flex cursor-pointer items-center gap-2 rounded-ui border border-line p-3 has-[:checked]:border-accent">
          <input type="radio" name="role" value="customer" defaultChecked className="accent-accent" /> Buy
        </label>
        <label className="flex cursor-pointer items-center gap-2 rounded-ui border border-line p-3 has-[:checked]:border-accent">
          <input type="radio" name="role" value="vendor" className="accent-accent" /> Sell
        </label>
      </fieldset>
      <label className={ui.label}>Full name<input name="fullName" required autoComplete="name" className={ui.input} /></label>
      <label className={ui.label}>Email<input name="email" type="email" required autoComplete="email" className={ui.input} /></label>
      <label className={ui.label}>Phone<input name="phone" type="tel" required placeholder="08012345678" className={ui.input} /></label>
      <label className={ui.label}>Password<input name="password" type="password" required minLength={8} autoComplete="new-password" className={ui.input} /></label>
      {state.error && <p className={ui.error}>{state.error}</p>}
      <button disabled={pending} className={ui.button}>{pending ? "Creating account…" : "Create account"}</button>
    </form>
  );
}
