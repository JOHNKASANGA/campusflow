"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ui } from "./ui/styles";

// Shown when a page below the root layout throws (e.g. the database is unreachable).
// The nav stays visible; the message is generic so no server details reach the browser.
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className={ui.page}>
      <section className={`${ui.card} flex flex-col gap-3`}>
        <h1 className={ui.h1}>Something went wrong</h1>
        <p className={ui.muted}>This page could not load. Check your connection and try again.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => retry()} className={ui.button}>
            Try again
          </button>
          <Link href="/" className={ui.buttonGhost}>
            Go home
          </Link>
        </div>
      </section>
    </main>
  );
}
