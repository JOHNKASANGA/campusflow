import Link from "next/link";
import { ui } from "./ui/styles";

// Themed 404 for unknown stores, products and orders (replaces Next's default white page).
export default function NotFound() {
  return (
    <main className={ui.narrow}>
      <h1 className={ui.h1}>Not found</h1>
      <p className={ui.muted}>That page doesn&apos;t exist, or you don&apos;t have access to it.</p>
      <Link href="/store" className={`${ui.button} self-start`}>Browse stores</Link>
    </main>
  );
}
