import Link from "next/link";

// Top bar on every page. Static links only (no session read), so pages stay prerenderable.
export function Nav() {
  return (
    <header className="border-b border-line">
      <nav className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-bold tracking-tight">
          Campus<span className="text-accent">Flow</span>
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/store" className="text-muted hover:text-ink">Stores</Link>
          <Link href="/vendor" className="text-muted hover:text-ink">Sell</Link>
          <Link href="/login" className="rounded-ui border border-line px-3 py-1.5 hover:border-accent">
            Log in
          </Link>
        </div>
      </nav>
    </header>
  );
}
