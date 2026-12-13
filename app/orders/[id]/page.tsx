import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/session";
import { getOrder } from "@/lib/orders/orders";
import { formatNaira } from "@/lib/marketplace/money";
import { isUuid } from "@/lib/ids";

const STATUS_TEXT: Record<string, string> = {
  pending: "Waiting for payment confirmation. Refresh in a moment.",
  paid: "Paid. The vendor has been notified.",
  fulfilled: "Delivered.",
  cancelled: "Cancelled.",
};

// Paystack sends the customer back here after paying. The status changes to "paid" only when
// Paystack's webhook confirms the payment (slice 7); the redirect alone proves nothing.
async function OrderContent({ params }: { params: PageProps<"/orders/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const order = isUuid(id) ? await getOrder(supabase, id) : null;
  if (!order) notFound();

  return (
    <>
      <h1 className="text-xl">Order from {order.store_name}</h1>
      <p>{STATUS_TEXT[order.status]}</p>
      <ul className="flex flex-col gap-1">
        {order.items.map((i, n) => (
          <li key={n} className="flex justify-between gap-2">
            <span>{i.qty} × {i.name}</span>
            <span>{formatNaira(i.qty * i.unit_price_kobo)}</span>
          </li>
        ))}
      </ul>
      <p className="font-medium">Total: {formatNaira(order.total_kobo)}</p>
    </>
  );
}

export default function OrderPage({ params }: PageProps<"/orders/[id]">) {
  return (
    <main className="max-w-xl mx-auto p-6 flex flex-col gap-4">
      <Link href="/store" className="underline">Back to stores</Link>
      <Suspense fallback={<p>Loading…</p>}>
        <OrderContent params={params} />
      </Suspense>
    </main>
  );
}
