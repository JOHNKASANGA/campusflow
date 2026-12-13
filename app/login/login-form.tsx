"use client";

import { useActionState } from "react";
import { signIn, type FormState } from "@/lib/auth/actions";

const input = "border rounded p-2 w-full";

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});

  return (
    <form action={action} className="flex flex-col gap-3">
      <label>Email<input name="email" type="email" required autoComplete="email" className={input} /></label>
      <label>Password<input name="password" type="password" required autoComplete="current-password" className={input} /></label>
      {state.error && <p className="text-red-700">{state.error}</p>}
      <button disabled={pending} className="border rounded p-2">{pending ? "Logging in…" : "Log in"}</button>
    </form>
  );
}
