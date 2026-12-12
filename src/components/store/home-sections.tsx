import Link from "next/link";
import { Banknote, RefreshCw, Smartphone, Truck } from "lucide-react";
import { formatMoney } from "@/lib/format";
import type { Category, Product, StoreSettings } from "@/lib/types";
import { ProductGrid } from "./product-card";

/** Trust strip right under the 3D shop. Built from the store's own shipping/payment settings. */
export function BenefitsStrip({ s }: { s: StoreSettings }) {
  const items = [
    {
      icon: Truck,
      title:
        s.free_shipping_min != null
          ? `Free shipping over ${formatMoney(s.free_shipping_min, s.currency)}`
          : `Shipping ${formatMoney(s.shipping_fee, s.currency)} nationwide`,
    },
    s.cod_enabled && { icon: Banknote, title: "Cash on Delivery" },
    (s.gcash_enabled || s.maya_enabled) && {
      icon: Smartphone,
      title: [s.gcash_enabled && "GCash", s.maya_enabled && "Maya"].filter(Boolean).join(" & ") + " accepted",
    },
    s.home_benefit_extra && { icon: RefreshCw, title: s.home_benefit_extra },
  ].filter(Boolean) as { icon: typeof Truck; title: string }[];

  return (
    <section className="border-b border-line bg-paper">
      <ul className="mx-auto max-w-7xl px-5 md:px-8 py-5 grid grid-cols-2 gap-y-4 gap-x-6 md:flex md:justify-between">
        {items.map(({ icon: Icon, title }) => (
          <li key={title} className="flex items-center gap-3 text-sm">
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
            <span>{title}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NewArrivals({ products, currency }: { products: Product[]; currency: string }) {
  if (!products.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-5 md:px-8 pt-20">
      <div className="flex items-end justify-between mb-8">
        <div>
          <p className="eyebrow text-muted">Just in</p>
          <h2 className="mt-2 font-serif text-4xl md:text-5xl">New arrivals</h2>
        </div>
        <Link href="/shop" className="eyebrow hover:opacity-60">
          Shop all
        </Link>
      </div>
      <ProductGrid products={products} currency={currency} />
    </section>
  );
}

type Tile = { label: string; href: string; image: string | null };

/** Two big tiles that match the 3D shop floors (e.g. Men / Women). */
export function ShopByFloor({ s, categories, products }: { s: StoreSettings; categories: Category[]; products: Product[] }) {
  const floor = (label: string | null, catId: string | null, image: string | null, fallback: string): Tile => {
    const cat = categories.find((c) => c.id === catId);
    const firstPhoto = cat ? products.find((p) => p.category_id === cat.id && p.images[0])?.images[0] : undefined;
    return {
      label: label || cat?.name || fallback,
      href: cat ? `/shop?category=${cat.slug}` : "/shop",
      image: image || firstPhoto || null,
    };
  };
  const tiles = [
    floor(s.floor1_label, s.floor1_category_id, s.floor1_image_url, "Men"),
    floor(s.floor2_label, s.floor2_category_id, s.floor2_image_url, "Women"),
  ];

  return (
    <section className="mx-auto max-w-7xl px-5 md:px-8 pt-20">
      <p className="eyebrow text-muted">Shop by floor</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {tiles.map((t, i) => (
          <Link key={t.label + i} href={t.href} className="group relative block aspect-[4/5] md:aspect-[4/3] overflow-hidden bg-ink">
            {t.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={t.image}
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover opacity-90 transition-transform duration-700 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#3a3632,#111)]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/0" />
            <div className="absolute inset-x-0 bottom-0 p-6 md:p-8 text-paper flex items-end justify-between">
              <div>
                <p className="eyebrow text-paper/70">{i + 1}F</p>
                <p className="mt-1 font-serif text-4xl md:text-6xl">{t.label}</p>
              </div>
              <span className="eyebrow border-b border-paper/60 pb-0.5 group-hover:border-paper">Shop now</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function Lookbook({ s }: { s: StoreSettings }) {
  const href = s.lookbook_link && s.lookbook_link.startsWith("/") ? s.lookbook_link : "/shop";
  return (
    <section className="mx-auto max-w-7xl px-5 md:px-8 pt-20">
      <div className="grid md:grid-cols-2 bg-ink text-paper overflow-hidden">
        <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[520px]">
          {s.lookbook_image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.lookbook_image_url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#3a3632,#111)]" />
          )}
        </div>
        <div className="p-8 md:p-14 flex flex-col justify-center">
          <p className="eyebrow text-paper/60">Lookbook</p>
          {s.lookbook_title && <h2 className="mt-4 font-serif text-5xl md:text-6xl leading-[1.02]">{s.lookbook_title}</h2>}
          {s.lookbook_text && <p className="mt-5 max-w-md text-paper/75">{s.lookbook_text}</p>}
          <div className="mt-9">
            <Link href={href} className="btn border-paper text-paper hover:bg-paper hover:text-ink">
              {s.lookbook_button || "Shop now"}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
