"use client";

import { useActionState } from "react";
import { signIn, type FormState } from "@/lib/auth/actions";
import { ui } from "@/app/ui/styles";

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});

  return (
    <form action={action} className={`${ui.card} flex flex-col gap-4`}>
      <label className={ui.label}>Email<input name="email" type="email" required autoComplete="email" className={ui.input} /></label>
      <label className={ui.label}>Password<input name="password" type="password" required autoComplete="current-password" className={ui.input} /></label>
      {state.error && <p className={ui.error}>{state.error}</p>}
      <button disabled={pending} className={ui.button}>{pending ? "Logging in…" : "Log in"}</button>
    </form>
  );
}
