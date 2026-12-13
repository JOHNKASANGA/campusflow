"use client";

import { useActionState } from "react";
import { signUp, type FormState } from "@/lib/auth/actions";

const input = "border rounded p-2 w-full";

export function SignupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, {});

  if (state.message) return <p className="text-green-700">{state.message}</p>;

  return (
    <form action={action} className="flex flex-col gap-3">
      <label>Full name<input name="fullName" required className={input} /></label>
      <label>Email<input name="email" type="email" required autoComplete="email" className={input} /></label>
      <label>Phone<input name="phone" type="tel" required placeholder="08012345678" className={input} /></label>
      <label>Password<input name="password" type="password" required minLength={8} autoComplete="new-password" className={input} /></label>
      <fieldset className="flex gap-4">
        <legend>I am a</legend>
        <label><input type="radio" name="role" value="customer" defaultChecked /> Customer</label>
        <label><input type="radio" name="role" value="vendor" /> Vendor</label>
      </fieldset>
      {state.error && <p className="text-red-700">{state.error}</p>}
      <button disabled={pending} className="border rounded p-2">{pending ? "Creating…" : "Sign up"}</button>
    </form>
  );
}
