import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// The confirmation email links here with ?code=...
// Exchanging the code logs the user in; then they go to /login with a fixed status flag.
// Redirects only to internal paths, so the link cannot be abused as an open redirect.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  let status = "failed";
  if (code) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) status = "confirmed";
    } catch {
      status = "failed";
    }
  }
  return NextResponse.redirect(new URL(`/login?status=${status}`, request.url));
}
