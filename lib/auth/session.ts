import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Use at the top of any protected Server Component or Server Function.
// getUser() asks Supabase to verify the session, so a forged cookie is rejected.
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return { supabase, user: data.user };
}

// Same, but only vendors get through; customers are sent to the home page.
export async function requireVendor() {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "vendor") redirect("/");
  return { supabase, user, profile };
}
