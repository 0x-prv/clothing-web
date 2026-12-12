import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/server";
import { getSettings, STORE_ID } from "@/lib/data";
import { formatDate, formatMoney, PAYMENT_LABELS, statusTone } from "@/lib/format";
import type { Order } from "@/lib/types";
import { ClearCart } from "@/components/store/clear-cart";
import { ProductImage } from "@/components/store/product-card";

export const metadata: Metadata = { title: "Order", robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OrderPage(props: PageProps<"/order/[id]">) {
  return (
    <div className="mx-auto max-w-3xl px-5 md:px-8 pt-12">
      <Suspense fallback={<div className="h-96 bg-surface animate-pulse" />}>
        <OrderContent {...props} />
      </Suspense>
    </div>
  );
}

async function OrderContent({ params, searchParams }: PageProps<"/order/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();

  // The order id is an unguessable UUID, so it works as a private link for guests too.
  const [{ data }, settings] = await Promise.all([
    createAdminClient()
      .from("orders")
      .select("*, order_items(*)")
      .eq("id", id)
      .eq("store_id", STORE_ID)
      .maybeSingle(),
    getSettings(),
  ]);
  const order = data as Order | null;
  if (!order) notFound();

  const justPlaced = sp.placed === "1";
  const c = settings.currency;

  return (
    <>
      {justPlaced && <ClearCart />}
      <p className="eyebrow text-muted">{justPlaced ? "Thank you" : "Order"}</p>
      <h1 className="mt-3 font-serif text-5xl md:text-6xl">
        {justPlaced ? "Your order is in." : order.order_number}
      </h1>
      <p className="mt-4 text-muted text-sm">
        Order <strong className="text-ink">{order.order_number}</strong> · {formatDate(order.created_at)}
      </p>
      {justPlaced && (
        <p className="mt-4 text-sm max-w-lg">
          {order.payment_method === "cod"
            ? "We'll confirm your order shortly. Please prepare the exact amount on delivery."
            : "We'll verify your payment and confirm your order shortly."}{" "}
          Save this page&apos;s link to check your order status anytime.
        </p>
      )}

      <div className="mt-8 flex flex-wrap gap-2">
        <Badge label={`Order: ${order.status}`} tone={statusTone(order.status)} />
        <Badge
          label={`${PAYMENT_LABELS[order.payment_method]}: ${order.payment_status}`}
          tone={statusTone(order.payment_status)}
        />
      </div>

      <ul className="mt-10 divide-y divide-line border-y border-line">
        {(order.order_items ?? []).map((item) => (
          <li key={item.id} className="flex gap-4 py-4 text-sm">
            <ProductImage src={item.image_url} alt={item.product_name} className="w-16 aspect-[3/4] shrink-0" />
            <div className="flex-1">
              <p>{item.product_name}</p>
              <p className="text-xs text-muted">
                {item.variant_label} × {item.quantity}
              </p>
            </div>
            <p className="tabular-nums">{formatMoney(item.line_total, c)}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6 ml-auto max-w-xs space-y-2 text-sm">
        <Row label="Subtotal" value={formatMoney(order.subtotal, c)} />
        <Row label="Shipping" value={Number(order.shipping_fee) === 0 ? "Free" : formatMoney(order.shipping_fee, c)} />
        <Row label="Total" value={formatMoney(order.total, c)} strong />
      </div>

      <div className="mt-10 grid gap-8 sm:grid-cols-2 text-sm">
        <div>
          <p className="eyebrow text-muted mb-2">Ship to</p>
          <p>{order.customer_name}</p>
          <p className="text-muted">
            {order.address_line}, {order.city}, {order.province} {order.postal_code}
          </p>
          <p className="text-muted">{order.phone}</p>
        </div>
        <div>
          <p className="eyebrow text-muted mb-2">Questions?</p>
          <p className="text-muted">
            {settings.contact_email || settings.contact_phone
              ? `Contact us at ${[settings.contact_email, settings.contact_phone].filter(Boolean).join(" or ")}.`
              : "Message us on our social pages."}
          </p>
        </div>
      </div>

      <Link href="/shop" className="btn btn-ghost mt-12">
        Continue shopping
      </Link>
    </>
  );
}

function Badge({ label, tone }: { label: string; tone: string }) {
  return <span className={`px-2.5 py-1 text-xs capitalize ring-1 ring-inset ${tone}`}>{label}</span>;
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "border-t border-line pt-2 text-base font-medium" : ""}`}>
      <span className={strong ? "" : "text-muted"}>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
