import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/session";
import { getOrder } from "@/lib/orders/orders";
import { formatNaira } from "@/lib/marketplace/money";
import { isUuid } from "@/lib/ids";
import { badge, ui } from "@/app/ui/styles";
import { whatsappChatLink } from "@/lib/marketplace/whatsapp";

const STATUS = {
  pending: { label: "Awaiting payment", tone: "warn", note: "Waiting for Paystack to confirm. Refresh in a moment." },
  paid: { label: "Paid", tone: "ok", note: "Payment confirmed." },
  fulfilled: { label: "Delivered", tone: "ok", note: "This order has been delivered." },
  cancelled: { label: "Cancelled", tone: "bad", note: "This order was cancelled." },
} as const;

// Paystack sends the customer back here. The status changes to "paid" only when Paystack's
// webhook confirms the payment; the redirect alone proves nothing.
async function OrderContent({ params }: { params: PageProps<"/orders/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const order = isUuid(id) ? await getOrder(supabase, id) : null;
  if (!order) notFound();
  const s = STATUS[order.status];
  const chat = whatsappChatLink(
    order.store_whatsapp,
    `Hi${order.store_name ? ` ${order.store_name}` : ""}, about my CampusFlow order ${order.id.slice(0, 8)} (${formatNaira(order.total_kobo)}).`,
  );

  return (
    <div className={`${ui.card} flex flex-col gap-4`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className={ui.muted}>Order from</p>
          <h1 className={ui.h1}>{order.store_name}</h1>
        </div>
        <span className={badge(s.tone)}>{s.label}</span>
      </div>
      <p className={ui.muted}>{s.note}</p>
      <ul className="flex flex-col gap-2 border-t border-line pt-4">
        {order.items.map((i, n) => (
          <li key={n} className="flex justify-between gap-4">
            <span>{i.qty} × {i.name}</span>
            <span className="num">{formatNaira(i.qty * i.unit_price_kobo)}</span>
          </li>
        ))}
      </ul>
      <div className="flex justify-between border-t border-line pt-4 text-lg font-semibold">
        <span>Total</span>
        <span className="num">{formatNaira(order.total_kobo)}</span>
      </div>
      {chat && (
        <a href={chat} target="_blank" rel="noopener noreferrer" className={`${ui.buttonGhost} self-start`}>
          Message the vendor on WhatsApp
        </a>
      )}
    </div>
  );
}

export default function OrderPage({ params }: PageProps<"/orders/[id]">) {
  return (
    <main className={ui.page}>
      <Link href="/store" className={`${ui.link} text-sm`}>← Back to stores</Link>
      <Suspense fallback={<p className={ui.muted}>Loading order…</p>}>
        <OrderContent params={params} />
      </Suspense>
    </main>
  );
}
