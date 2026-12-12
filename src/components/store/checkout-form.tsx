"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { placeOrder, type CheckoutState } from "@/app/(store)/checkout/actions";
import { compressImage } from "@/lib/image";
import { formatMoney } from "@/lib/format";
import type { PaymentMethod, StoreSettings } from "@/lib/types";
import { useCart } from "./cart";
import { shippingFor } from "./cart-view";
import { ProductImage } from "./product-card";

export function CheckoutForm({
  settings,
  signedIn,
  defaults,
}: {
  settings: StoreSettings;
  signedIn: boolean;
  defaults: { customer_name: string; email: string; phone: string };
}) {
  const { items, subtotal, ready } = useCart();
  const [state, formAction, pending] = useActionState<CheckoutState, FormData>(placeOrder, null);

  const methods = (
    [
      settings.cod_enabled && { id: "cod", label: "Cash on Delivery" },
      settings.gcash_enabled && { id: "gcash", label: "GCash" },
      settings.maya_enabled && { id: "maya", label: "Maya" },
    ] as const
  ).filter(Boolean) as { id: PaymentMethod; label: string }[];

  const [method, setMethod] = useState<PaymentMethod | undefined>(methods[0]?.id);
  const [proof, setProof] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

  if (!ready) return <div className="h-96 bg-surface animate-pulse" />;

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

  const shipping = shippingFor(subtotal, settings.shipping_fee, settings.free_shipping_min);
  const v = (name: string, fallback = "") => state?.fields?.[name] ?? fallback;
  const wallet =
    method === "gcash"
      ? { name: settings.gcash_name, number: settings.gcash_number, qr: settings.gcash_qr_url, label: "GCash" }
      : method === "maya"
        ? { name: settings.maya_name, number: settings.maya_number, qr: settings.maya_qr_url, label: "Maya" }
        : null;

  async function onProofChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreparing(true);
    const small = await compressImage(file);
    setProof(small);
    if (proofPreview) URL.revokeObjectURL(proofPreview);
    setProofPreview(URL.createObjectURL(small));
    setPreparing(false);
  }

  function submit(formData: FormData) {
    formData.set("items", JSON.stringify(items.map((i) => ({ variantId: i.variantId, quantity: i.quantity }))));
    if (method !== "cod" && proof) formData.set("payment_proof", proof);
    else formData.delete("payment_proof");
    formAction(formData);
  }

  if (!methods.length) {
    return <p className="text-sm text-muted">Checkout is temporarily unavailable. Please contact the store.</p>;
  }

  return (
    <form action={submit} className="grid gap-12 md:grid-cols-12">
      <div className="md:col-span-7 space-y-10">
        {!signedIn && (
          <p className="text-sm text-muted">
            Have an account?{" "}
            <Link href="/login?next=/checkout" className="text-ink underline underline-offset-4">
              Log in
            </Link>{" "}
            to track your orders. Or continue as guest.
          </p>
        )}

        <fieldset className="space-y-4">
          <legend className="eyebrow text-muted mb-4">Contact</legend>
          <Field label="Full name" name="customer_name" defaultValue={v("customer_name", defaults.customer_name)} required autoComplete="name" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" name="email" type="email" defaultValue={v("email", defaults.email)} required autoComplete="email" />
            <Field label="Mobile number" name="phone" type="tel" defaultValue={v("phone", defaults.phone)} required autoComplete="tel" placeholder="09XX XXX XXXX" />
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="eyebrow text-muted mb-4">Delivery address</legend>
          <Field label="House no., street, barangay" name="address_line" defaultValue={v("address_line")} required autoComplete="street-address" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="City / Municipality" name="city" defaultValue={v("city")} required autoComplete="address-level2" />
            <Field label="Province" name="province" defaultValue={v("province")} required autoComplete="address-level1" />
            <Field label="Postal code" name="postal_code" defaultValue={v("postal_code")} autoComplete="postal-code" />
          </div>
          <div>
            <label className="label" htmlFor="notes">
              Notes for the rider (optional)
            </label>
            <textarea id="notes" name="notes" rows={2} defaultValue={v("notes")} className="field" />
          </div>
        </fieldset>

        <fieldset>
          <legend className="eyebrow text-muted mb-4">Payment</legend>
          <div className="space-y-2">
            {methods.map((m) => (
              <label
                key={m.id}
                className={`flex items-center gap-3 border px-4 py-3 cursor-pointer text-sm ${method === m.id ? "border-ink" : "border-line"}`}
              >
                <input
                  type="radio"
                  name="payment_method"
                  value={m.id}
                  checked={method === m.id}
                  onChange={() => setMethod(m.id)}
                  className="accent-[var(--ink)]"
                />
                {m.label}
              </label>
            ))}
          </div>

          {wallet && (
            <div className="mt-5 bg-surface p-5 space-y-4 text-sm">
              <p>
                Send <strong className="tabular-nums">{formatMoney(subtotal + shipping, settings.currency)}</strong> via{" "}
                {wallet.label}, then upload a screenshot of the receipt.
              </p>
              <div className="flex flex-col sm:flex-row gap-5">
                {wallet.qr && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={wallet.qr} alt={`${wallet.label} QR code`} className="w-44 h-44 object-contain bg-white p-2" />
                )}
                <div className="space-y-1">
                  {wallet.name && (
                    <p>
                      <span className="text-muted">Account name:</span> {wallet.name}
                    </p>
                  )}
                  {wallet.number && (
                    <p>
                      <span className="text-muted">Number:</span> <span className="tabular-nums">{wallet.number}</span>
                    </p>
                  )}
                </div>
              </div>
              <Field label="Reference number (optional)" name="payment_reference" defaultValue={v("payment_reference")} />
              <div>
                <label className="label" htmlFor="payment_proof">
                  Screenshot of payment *
                </label>
                <input
                  id="payment_proof"
                  name="payment_proof"
                  type="file"
                  accept="image/*"
                  onChange={onProofChange}
                  className="block w-full text-sm file:mr-4 file:border file:border-ink file:bg-transparent file:px-4 file:py-2 file:text-xs file:uppercase file:tracking-widest"
                />
                {proofPreview && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={proofPreview} alt="Payment proof preview" className="mt-3 h-40 w-auto object-contain" />
                )}
              </div>
            </div>
          )}
        </fieldset>
      </div>

      <aside className="md:col-span-5">
        <div className="bg-surface p-6 md:sticky md:top-24">
          <p className="eyebrow text-muted mb-4">Order summary</p>
          <ul className="space-y-4 mb-6">
            {items.map((i) => (
              <li key={i.variantId} className="flex gap-3 text-sm">
                <ProductImage src={i.image} alt={i.name} className="w-14 aspect-[3/4] shrink-0" />
                <div className="flex-1">
                  <p>{i.name}</p>
                  <p className="text-xs text-muted">
                    {[i.size, i.color].filter(Boolean).join(" / ")} × {i.quantity}
                  </p>
                </div>
                <p className="tabular-nums">{formatMoney(i.price * i.quantity, settings.currency)}</p>
              </li>
            ))}
          </ul>
          <div className="space-y-2 text-sm border-t border-line pt-4">
            <Row label="Subtotal" value={formatMoney(subtotal, settings.currency)} />
            <Row label="Shipping" value={shipping === 0 ? "Free" : formatMoney(shipping, settings.currency)} />
            <div className="border-t border-line pt-2">
              <Row label="Total" value={formatMoney(subtotal + shipping, settings.currency)} strong />
            </div>
          </div>

          {state?.error && (
            <p role="alert" className="mt-4 text-sm text-rose-700 bg-rose-50 px-3 py-2">
              {state.error}
            </p>
          )}

          <button type="submit" disabled={pending || preparing} className="btn btn-solid w-full mt-6">
            {pending ? "Placing order…" : preparing ? "Preparing image…" : "Place order"}
          </button>
          <p className="mt-3 text-xs text-muted text-center">
            Prices and stock are confirmed when you place the order.
          </p>
        </div>
      </aside>
    </form>
  );
}

function Field({
  label,
  name,
  ...props
}: { label: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label}
        {props.required && " *"}
      </label>
      <input id={name} name={name} className="field" {...props} />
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
