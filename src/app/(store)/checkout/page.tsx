import type { Metadata } from "next";
import { Suspense } from "react";
import { getSettings } from "@/lib/data";
import { getSession } from "@/lib/auth";
import { CheckoutForm } from "@/components/store/checkout-form";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 md:px-8 pt-12">
      <h1 className="font-serif text-5xl md:text-6xl mb-10">Checkout</h1>
      <Suspense fallback={<div className="h-96 bg-surface animate-pulse" />}>
        <CheckoutContent />
      </Suspense>
    </div>
  );
}

async function CheckoutContent() {
  const [settings, { user, profile }] = await Promise.all([getSettings(), getSession()]);
  return (
    <CheckoutForm
      settings={settings}
      signedIn={!!user}
      defaults={{
        customer_name: profile?.full_name ?? "",
        email: user?.email ?? "",
        phone: profile?.phone ?? "",
      }}
    />
  );
}
