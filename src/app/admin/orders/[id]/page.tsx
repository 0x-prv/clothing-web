import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { getSettings, STORE_ID } from "@/lib/data";
import { formatDate, formatMoney, PAYMENT_LABELS } from "@/lib/format";
import type { Order } from "@/lib/types";
import { Card, StatusBadge } from "@/components/admin/ui";
import { OrderProgress, PaymentActions } from "@/components/admin/order-actions";
import { ProductImage } from "@/components/store/product-card";

const UUID = /^[0-9a-f-]{36}$/i;

export default async function AdminOrderDetail({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();

  const [{ data }, settings] = await Promise.all([
    supabase.from("orders").select("*, order_items(*)").eq("id", id).eq("store_id", STORE_ID).maybeSingle(),
    getSettings(),
  ]);
  const order = data as Order | null;
  if (!order) notFound();

  // Private bucket → short-lived signed link (page is admin-only)
  let proofUrl: string | null = null;
  if (order.payment_proof_path) {
    const { data: signed } = await createAdminClient()
      .storage.from("payment-proofs")
      .createSignedUrl(order.payment_proof_path, 60 * 30);
    proofUrl = signed?.signedUrl ?? null;
  }

  const c = settings.currency;

  return (
    <>
      <Link href="/admin/orders" className="mb-3 inline-flex text-sm text-neutral-500 hover:text-neutral-900">
        ← All orders
      </Link>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <h1 className="text-[28px] font-semibold tracking-tight">{order.customer_name}</h1>
        <StatusBadge status={order.status} />
        <span className="text-sm text-neutral-500">
          {order.order_number} · {formatDate(order.created_at)}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6 lg:order-1">
          <Card>
            <h2 className="px-6 py-4 border-b border-neutral-100 text-sm font-semibold">What they ordered</h2>
            <ul className="divide-y divide-neutral-100">
              {(order.order_items ?? []).map((item) => (
                <li key={item.id} className="flex items-center gap-4 px-5 py-3 text-sm">
                  <ProductImage src={item.image_url} alt="" className="h-14 w-11 rounded shrink-0 text-[0px]" />
                  <div className="flex-1">
                    {item.product_id ? (
                      <Link href={`/admin/products/${item.product_id}`} className="font-medium hover:underline">
                        {item.product_name}
                      </Link>
                    ) : (
                      <p className="font-medium">{item.product_name}</p>
                    )}
                    <p className="text-xs text-neutral-500">{item.variant_label}</p>
                  </div>
                  <p className="text-neutral-500 tabular-nums">
                    {formatMoney(item.unit_price, c)} × {item.quantity}
                  </p>
                  <p className="w-24 text-right tabular-nums">{formatMoney(item.line_total, c)}</p>
                </li>
              ))}
            </ul>
            <div className="border-t border-neutral-200 px-5 py-4 space-y-1 text-sm">
              <div className="flex justify-between text-neutral-500">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatMoney(order.subtotal, c)}</span>
              </div>
              <div className="flex justify-between text-neutral-500">
                <span>Shipping</span>
                <span className="tabular-nums">{formatMoney(order.shipping_fee, c)}</span>
              </div>
              <div className="flex justify-between font-semibold pt-1">
                <span>Total</span>
                <span className="tabular-nums">{formatMoney(order.total, c)}</span>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold mb-3">Proof of payment</h2>
            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <p>
                  <span className="text-neutral-500">Method:</span> {PAYMENT_LABELS[order.payment_method]}
                </p>
                <p className="flex items-center gap-2">
                  <span className="text-neutral-500">Status:</span> <StatusBadge status={order.payment_status} />
                </p>
                {order.payment_reference && (
                  <p>
                    <span className="text-neutral-500">Reference:</span> {order.payment_reference}
                  </p>
                )}
              </div>
              {proofUrl ? (
                <a href={proofUrl} target="_blank" rel="noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={proofUrl} alt="Proof of payment" className="max-h-72 rounded-md border border-neutral-200 object-contain" />
                  <span className="text-xs text-neutral-500">Open full size ↗</span>
                </a>
              ) : (
                order.payment_method !== "cod" && <p className="text-sm text-neutral-500">No proof uploaded.</p>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="mb-5 text-sm font-semibold">Order progress</h2>
            <OrderProgress id={order.id} status={order.status} />
          </Card>

          <Card className="p-6">
            <h2 className="mb-1 text-sm font-semibold">Payment · {PAYMENT_LABELS[order.payment_method]}</h2>
            <p className="mb-4 text-xs text-neutral-500">
              {order.payment_method === "cod"
                ? "The customer pays the rider when the parcel arrives."
                : "Check the screenshot below against your e-wallet before marking it as paid."}
            </p>
            <PaymentActions id={order.id} method={order.payment_method} status={order.payment_status} />
          </Card>

          <Card className="p-5 text-sm space-y-1">
            <h2 className="font-semibold mb-2">Customer</h2>
            <p>{order.customer_name}</p>
            <p>
              <a href={`mailto:${order.email}`} className="text-neutral-600 hover:underline">
                {order.email}
              </a>
            </p>
            <p>
              <a href={`tel:${order.phone}`} className="text-neutral-600 hover:underline">
                {order.phone}
              </a>
            </p>
            <p className="text-xs text-neutral-500 pt-1">{order.user_id ? "Registered customer" : "Guest checkout"}</p>
          </Card>

          <Card className="p-5 text-sm space-y-1">
            <h2 className="font-semibold mb-2">Deliver to</h2>
            <p>{order.address_line}</p>
            <p>
              {order.city}, {order.province} {order.postal_code}
            </p>
            {order.notes && (
              <p className="pt-2 text-neutral-600">
                <span className="text-neutral-500">Notes:</span> {order.notes}
              </p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
