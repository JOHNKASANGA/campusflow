"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { validateLogin, validateSignup } from "./validate";

export type FormState = { error?: string; message?: string };

function siteUrl(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  if (!url) throw new Error("Missing NEXT_PUBLIC_SITE_URL (see .env.example)");
  return url.replace(/\/$/, "");
}

// Creates the account. The signup trigger copies role/name/phone into profiles.
// Email confirmation is on, so the user must click the emailed link before logging in.
export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = validateSignup(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };
  const { email, password, fullName, phone, role } = parsed.data;

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { role, full_name: fullName, phone },
        emailRedirectTo: `${siteUrl()}/auth/callback`,
      },
    });
    if (error) return { error: "Could not create the account. Try again later." };
  } catch {
    return { error: "Could not create the account. Try again later." };
  }
  return { message: "Check your email and click the link to confirm your account." };
}

// Logs in, then sends vendors to their dashboard and customers to the home page.
export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = validateLogin(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.error };

  let destination = "/";
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error || !data.user) {
      return { error: "Invalid email or password, or email not yet confirmed." };
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .single();
    if (profile?.role === "vendor") destination = "/vendor";
  } catch {
    return { error: "Could not log in. Try again later." };
  }
  redirect(destination);
}

export async function signOut(): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Still send the user to /login; the session cookie expires on its own.
  }
  redirect("/login");
}
