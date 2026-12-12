"use client";

import Link from "next/link";
import { formatMoney } from "@/lib/format";
import { useCart } from "./cart";
import { ProductImage } from "./product-card";

export function shippingFor(subtotal: number, fee: number, freeMin: number | null) {
  return freeMin != null && subtotal >= freeMin ? 0 : fee;
}

export function CartView({
  currency,
  shippingFee,
  freeShippingMin,
}: {
  currency: string;
  shippingFee: number;
  freeShippingMin: number | null;
}) {
  const { items, subtotal, setQuantity, remove, ready } = useCart();

  if (!ready) return <div className="h-40 bg-surface animate-pulse" />;

  if (!items.length) {
    return (
      <div className="py-20 text-center border-y border-line">
        <p className="font-serif text-3xl">Your bag is empty.</p>
        <Link href="/shop" className="btn btn-solid mt-8">
          Continue shopping
        </Link>
      </div>
    );
  }

  const shipping = shippingFor(subtotal, shippingFee, freeShippingMin);

  return (
    <div className="grid gap-12 md:grid-cols-12">
      <ul className="md:col-span-8 divide-y divide-line border-y border-line">
        {items.map((item) => (
          <li key={item.variantId} className="flex gap-4 py-5">
            <Link href={`/product/${item.slug}`} className="w-24 shrink-0">
              <ProductImage src={item.image} alt={item.name} className="w-24 aspect-[3/4]" />
            </Link>
            <div className="flex-1 flex flex-col">
              <div className="flex justify-between gap-4">
                <div>
                  <Link href={`/product/${item.slug}`} className="text-sm hover:opacity-60">
                    {item.name}
                  </Link>
                  <p className="text-xs text-muted mt-1">{[item.size, item.color].filter(Boolean).join(" / ")}</p>
                </div>
                <p className="text-sm tabular-nums">{formatMoney(item.price * item.quantity, currency)}</p>
              </div>
              <div className="mt-auto flex items-center justify-between pt-4">
                <div className="flex items-center border border-line">
                  <button
                    type="button"
                    className="px-3 py-1.5"
                    onClick={() => setQuantity(item.variantId, item.quantity - 1)}
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <span className="w-8 text-center tabular-nums text-sm">{item.quantity}</span>
                  <button
                    type="button"
                    className="px-3 py-1.5"
                    onClick={() => setQuantity(item.variantId, item.quantity + 1)}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
                <button type="button" onClick={() => remove(item.variantId)} className="eyebrow text-muted hover:text-ink">
                  Remove
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <aside className="md:col-span-4">
        <div className="bg-surface p-6 space-y-3 text-sm">
          <Row label="Subtotal" value={formatMoney(subtotal, currency)} />
          <Row label="Shipping" value={shipping === 0 ? "Free" : formatMoney(shipping, currency)} />
          {freeShippingMin != null && shipping > 0 && (
            <p className="text-xs text-muted">
              Add {formatMoney(freeShippingMin - subtotal, currency)} more for free shipping.
            </p>
          )}
          <div className="border-t border-line pt-3">
            <Row label="Total" value={formatMoney(subtotal + shipping, currency)} strong />
          </div>
          <Link href="/checkout" className="btn btn-solid w-full mt-3">
            Checkout
          </Link>
          <Link href="/shop" className="block text-center eyebrow text-muted hover:text-ink pt-2">
            Continue shopping
          </Link>
        </div>
      </aside>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "text-base font-medium" : ""}`}>
      <span className={strong ? "" : "text-muted"}>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
