import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/lib/auth/actions";
import { getViewer } from "@/lib/auth/session";
import { ui } from "./styles";

// Top bar on every page. The logo and Stores link are static; the account part reads the
// session, so it sits inside <Suspense> and streams in (the rest of the page stays prerenderable).
export function Nav() {
  return (
    <header className="border-b border-line">
      <nav className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-bold tracking-tight">
          Campus<span className="text-accent">Flow</span>
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/store" className="text-muted hover:text-ink">Stores</Link>
          {/* Fallback reserves the space so the bar doesn't jump, and shows no wrong "Log in". */}
          <Suspense fallback={<span className="inline-block h-8 w-20" aria-hidden />}>
            <NavAccount />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}

async function NavAccount() {
  const viewer = await getViewer();

  if (!viewer) {
    return (
      <>
        <Link href="/vendor" className="text-muted hover:text-ink">Sell</Link>
        <Link href="/login" className={ui.navButton}>Log in</Link>
      </>
    );
  }

  return (
    <>
      {viewer.role === "vendor" && (
        <Link href="/vendor" className="text-muted hover:text-ink">Dashboard</Link>
      )}
      <form action={signOut}>
        <button type="submit" className={ui.navButton}>Log out</button>
      </form>
    </>
  );
}
