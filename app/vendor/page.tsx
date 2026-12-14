import Link from "next/link";
import { Suspense } from "react";
import { requireVendor } from "@/lib/auth/session";
import { getMyStore } from "@/lib/marketplace/stores";
import { listMyProducts } from "@/lib/marketplace/products";
import { formatNaira } from "@/lib/marketplace/money";
import { getLedgerSummary, listRecentExpenses, parsePeriod, PERIODS } from "@/lib/ledger/summary";
import { listStoreOrders } from "@/lib/orders/vendor-orders";
import { badge, ui } from "@/app/ui/styles";
import { storeUrl, whatsappChatLinkAnyFormat, whatsappShareLink } from "@/lib/marketplace/whatsapp";
import { StoreForm } from "./store-form";
import { DeliveredButton, ExpenseForm } from "./dashboard-forms";

const ORDER_BADGE = {
  paid: { label: "Paid", tone: "ok" },
  fulfilled: { label: "Delivered", tone: "neutral" },
  pending: { label: "Unpaid", tone: "warn" },
  cancelled: { label: "Cancelled", tone: "neutral" },
} as const;

function Stat({ label, value, tone }: { label: string; value: number; tone?: "ok" | "bad" }) {
  const color = tone === "ok" ? "text-ok" : tone === "bad" ? "text-bad" : "";
  return (
    <div className={`${ui.card} flex flex-col gap-1`}>
      <span className={ui.muted}>{label}</span>
      <span className={`num text-xl font-semibold ${color}`}>{formatNaira(value)}</span>
    </div>
  );
}

// Everything here reads the session or the URL at request time, so it sits inside <Suspense>.
async function Dashboard({ searchParams }: { searchParams: PageProps<"/vendor">["searchParams"] }) {
  const { supabase, user, profile } = await requireVendor();
  const store = await getMyStore(supabase, user.id);

  if (!store) {
    return (
      <>
        <div className="flex flex-col gap-1">
          <p className={ui.muted}>Signed in as {profile.full_name ?? "vendor"}</p>
          <h1 className={ui.h1}>Set up your store</h1>
        </div>
        <section className={`${ui.card} flex flex-col gap-4`}>
          <h2 className={ui.h2}>Name your store to start selling</h2>
          <StoreForm store={null} />
        </section>
      </>
    );
  }
  const shareUrl = storeUrl(store.id);

  const period = parsePeriod((await searchParams).period);
  const [summary, orders, products, expenses] = await Promise.all([
    getLedgerSummary(supabase, store.id, period),
    listStoreOrders(supabase, store.id),
    listMyProducts(supabase, store.id),
    listRecentExpenses(supabase, store.id),
  ]);
  const lowStock = products.filter((p) => p.active && p.lowStock);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className={ui.muted}>Signed in as {profile.full_name ?? "vendor"}</p>
          <h1 className={ui.h1}>{store.store_name}</h1>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href="/vendor/products" className={ui.buttonGhost}>Products</Link>
          <Link href={`/store/${store.id}`} className={ui.buttonGhost}>View shop</Link>
          {shareUrl && (
            <a
              href={whatsappShareLink(`Order from ${store.store_name} on CampusFlow: ${shareUrl}`)}
              target="_blank"
              rel="noopener noreferrer"
              className={ui.button}
            >
              Share on WhatsApp
            </a>
          )}
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <nav className="flex gap-1 overflow-x-auto" aria-label="Period">
          {PERIODS.map((p) => (
            <Link
              key={p.key}
              href={`/vendor?period=${p.key}`}
              aria-current={p.key === period ? "page" : undefined}
              className={`rounded-ui border px-3 py-1.5 text-sm ${p.key === period ? "border-accent text-ink" : "border-line text-muted hover:text-ink"}`}
            >
              {p.label}
            </Link>
          ))}
        </nav>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Sales" value={summary.sales} />
          <Stat label="Cost of goods" value={summary.cogs} />
          <Stat label="Expenses" value={summary.expenses} />
          <Stat label="Profit" value={summary.profit} tone={summary.profit < 0 ? "bad" : "ok"} />
        </div>
        <p className="text-xs text-muted">Profit = sales − cost of goods − expenses − refunds. Cost of goods uses the cost price you set on each product.</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={ui.h2}>Orders</h2>
        {orders.length === 0 && <p className={`${ui.card} ${ui.muted}`}>No paid orders yet. Share your shop link to get your first one.</p>}
        <ul className="flex flex-col gap-3">
          {orders.map((o) => {
            const b = ORDER_BADGE[o.status];
            const chat = whatsappChatLinkAnyFormat(
              o.customer_phone,
              `Hi${o.customer_name ? ` ${o.customer_name}` : ""}, this is ${store.store_name} about your CampusFlow order ${o.id.slice(0, 8)}.`,
            );
            return (
              <li key={o.id} className={`${ui.card} flex flex-col gap-3`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-sm">{o.items.map((i) => `${i.qty} × ${i.name}`).join(", ")}</span>
                    <span className="text-xs text-muted">{new Date(o.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })}</span>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="num font-semibold">{formatNaira(o.total_kobo)}</span>
                    <span className={badge(b.tone)}>{b.label}</span>
                    {o.needs_attention && <span className={badge("bad")}>Needs attention</span>}
                  </div>
                </div>
                {o.needs_attention && (
                  <p className="text-xs text-muted">
                    {o.status === "pending"
                      ? "A payment came in that doesn't match this order's total. Check Paystack before delivering."
                      : "Paid for more than your stock and pre-order limit. Restock or contact the customer."}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span>
                    <span className="text-muted">Customer: </span>
                    {o.customer_name ?? "—"}
                  </span>
                  {o.customer_phone && (
                    <a href={`tel:${o.customer_phone}`} className={`${ui.link} num`}>
                      {o.customer_phone}
                    </a>
                  )}
                  {chat && (
                    <a href={chat} target="_blank" rel="noopener noreferrer" className={ui.link}>
                      WhatsApp customer
                    </a>
                  )}
                </div>
                {o.status === "paid" && <DeliveredButton orderId={o.id} />}
              </li>
            );
          })}
        </ul>
      </section>

      {lowStock.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className={ui.h2}>Running low</h2>
          <ul className={`${ui.card} flex flex-col divide-y divide-line`}>
            {lowStock.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                <Link href={`/vendor/products/${p.id}`} className="hover:text-accent">{p.name}</Link>
                <span className={badge(p.stock === 0 && !p.preorder ? "bad" : "warn")}>
                  {p.stock < 0 ? `Owed ${-p.stock}` : p.stock === 0 ? (p.preorder ? "Pre-order" : "Out") : `${p.stock} left`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={`${ui.card} flex flex-col gap-4`}>
        <h2 className={ui.h2}>Add an expense</h2>
        <ExpenseForm today={today} />
        {expenses.length > 0 && (
          <ul className="flex flex-col gap-2 border-t border-line pt-4 text-sm">
            {expenses.map((e) => (
              <li key={e.id} className="flex justify-between gap-3">
                <span>{e.description ?? "Expense"} <span className="text-muted">· {e.entry_date}</span></span>
                <span className="num">{formatNaira(e.amount_kobo)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={`${ui.card} flex flex-col gap-4`}>
        <h2 className={ui.h2}>Store settings</h2>
        <StoreForm store={store} />
      </section>
    </>
  );
}

export default function VendorHome({ searchParams }: PageProps<"/vendor">) {
  return (
    <main className={ui.page}>
      <Suspense fallback={<p className={ui.muted}>Loading dashboard…</p>}>
        <Dashboard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
