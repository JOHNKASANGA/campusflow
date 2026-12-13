import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicSupabaseEnv } from "@/lib/supabase/env";

function isVendorPath(pathname: string): boolean {
  return pathname === "/vendor" || pathname.startsWith("/vendor/");
}

// Runs before each matched request:
// 1. refreshes the Supabase session cookie so logins don't silently expire;
// 2. sends logged-out visitors away from /vendor/* (pages also check, as a second layer).
// Any failure (missing env, network) counts as logged out, so vendor pages fail closed.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  let loggedIn = false;
  try {
    const { url, key } = getPublicSupabaseEnv();
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    const { data } = await supabase.auth.getUser();
    loggedIn = Boolean(data.user);
  } catch (err) {
    // Server log only; the visitor just sees /login.
    console.error("proxy auth check failed:", err instanceof Error ? err.message : "unknown error");
    loggedIn = false;
  }

  if (!loggedIn && isVendorPath(request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return response;
}

export const config = {
  matcher: ["/((?!api/paystack/webhook|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
