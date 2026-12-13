import { redirect, unstable_rethrow } from "next/navigation";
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

export type Viewer = { userId: string; role: "vendor" | "customer" | null };

// Who is looking at the page, without redirecting (for the nav). Never throws: any failure
// counts as logged out, and a failed role lookup keeps the user logged in with role null.
export async function getViewer(): Promise<Viewer | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    try {
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).single();
      const role = profile?.role === "vendor" || profile?.role === "customer" ? profile.role : null;
      return { userId: data.user.id, role };
    } catch (err) {
      unstable_rethrow(err);
      console.error("getViewer: role lookup failed", err instanceof Error ? err.message : err);
      return { userId: data.user.id, role: null };
    }
  } catch (err) {
    unstable_rethrow(err);
    console.error("getViewer: session lookup failed", err instanceof Error ? err.message : err);
    return null;
  }
}
