import Link from "next/link";
import { ui, badge } from "./ui/styles";

// Static, labelled example of what CampusFlow records for one paid order (sale, cost, stock).
function SalesPreview() {
  const rows = [
    { name: "Jollof rice (pack)", qty: 2, total: "₦3,000.00" },
    { name: "Zobo (50cl)", qty: 3, total: "₦1,500.00" },
  ];
  return (
    <figure className={`${ui.card} flex flex-col gap-4`}>
      <figcaption className="text-xs uppercase tracking-wide text-muted">Example order</figcaption>
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted">Order cf_7a3e…</span>
        <span className={badge("ok")}>Paid</span>
      </div>
      <ul className="flex flex-col gap-2 text-sm">
        {rows.map((r) => (
          <li key={r.name} className="flex justify-between gap-4">
            <span>{r.qty} × {r.name}</span>
            <span className="num">{r.total}</span>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-3 gap-2 border-t border-line pt-4 text-sm">
        <div><p className="text-muted">Sales</p><p className="num font-semibold">₦4,500</p></div>
        <div><p className="text-muted">Cost</p><p className="num font-semibold">₦2,800</p></div>
        <div><p className="text-muted">Profit</p><p className="num font-semibold text-ok">₦1,700</p></div>
      </div>
      <p className="text-xs text-muted">Stock updated automatically · Zobo: 4 left <span className={badge("warn")}>Low</span></p>
    </figure>
  );
}

export default function Home() {
  return (
    <main className={`${ui.page} md:grid md:grid-cols-2 md:items-center md:gap-12 md:py-16`}>
      <section className="flex flex-col gap-6">
        <p className="text-sm font-medium text-accent">For student vendors at UNILAG</p>
        <h1 className="text-4xl font-bold leading-tight tracking-tight">
          Sell on campus. Every order tracked to the naira.
        </h1>
        <p className="text-muted">
          Customers pay with Paystack. Each paid order updates your stock and records the sale and its cost, so
          you stop guessing from WhatsApp chats and bank alerts.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/store" className={ui.button}>Browse stores</Link>
          <Link href="/signup" className={ui.buttonGhost}>Start selling</Link>
        </div>
      </section>
      <SalesPreview />
    </main>
  );
}
