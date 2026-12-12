import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import { CartView } from "@/components/store/cart-view";

export const metadata: Metadata = { title: "Bag" };

export default async function CartPage() {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-5xl px-5 md:px-8 pt-12">
      <h1 className="font-serif text-5xl md:text-6xl mb-10">Your bag</h1>
      <CartView currency={s.currency} shippingFee={s.shipping_fee} freeShippingMin={s.free_shipping_min} />
    </div>
  );
}
