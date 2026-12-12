import Link from "next/link";
import { getCategories, getProducts, getSettings, getShopFloors } from "@/lib/data";
import { Shop3DHero } from "@/components/store/shop3d/hero";
import { ProductGrid } from "@/components/store/product-card";

export default async function HomePage() {
  const [s, featured, latest, categories, floors] = await Promise.all([
    getSettings(),
    getProducts({ featured: true, limit: 4 }),
    getProducts({ limit: 8 }),
    getCategories(),
    getShopFloors(),
  ]);
  const spotlight = featured.length ? featured : latest.slice(0, 4);

  if (floors.length > 0) {
    // header (64px) + announcement bar (~32px) sit above the full-screen shop
    return (
      <Shop3DHero
        floors={floors}
        storeName={s.store_name}
        signText={s.sign_text?.trim() || [s.store_name, s.tagline].filter(Boolean).join("  •  ")}
        currency={s.currency}
        topOffset={64 + (s.announcement ? 32 : 0)}
      />
    );
  }

  return (
    <>
      <section className="relative">
        <div className="mx-auto max-w-7xl px-5 md:px-8 pt-14 md:pt-24 pb-16 grid md:grid-cols-12 gap-10 items-end">
          <div className="md:col-span-6 fade-in">
            <p className="eyebrow text-muted">{s.tagline}</p>
            <h1 className="mt-5 font-serif text-5xl leading-[1.02] md:text-7xl lg:text-8xl tracking-tight">
              {s.hero_title}
            </h1>
            {s.hero_subtitle && <p className="mt-6 max-w-md text-muted">{s.hero_subtitle}</p>}
            <div className="mt-9 flex gap-3">
              <Link href="/shop" className="btn btn-solid">
                Shop the collection
              </Link>
            </div>
          </div>
          <div className="md:col-span-6">
            {s.hero_image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={s.hero_image_url}
                alt=""
                className="w-full aspect-[4/5] md:aspect-[5/6] object-cover bg-surface"
              />
            ) : (
              <div className="w-full aspect-[4/5] md:aspect-[5/6] bg-surface flex items-end p-8">
                <p className="font-serif italic text-2xl text-muted">Add a hero image in Admin → Settings</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Categories */}
      {categories.length > 0 && (
        <section className="border-y border-line">
          <div className="mx-auto max-w-7xl px-5 md:px-8 py-5 flex gap-8 overflow-x-auto">
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/shop?category=${c.slug}`}
                className="font-serif text-2xl md:text-3xl whitespace-nowrap hover:italic"
              >
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured */}
      <section className="mx-auto max-w-7xl px-5 md:px-8 pt-20">
        <div className="flex items-end justify-between mb-8">
          <h2 className="font-serif text-4xl md:text-5xl">{featured.length ? "Featured" : "New in"}</h2>
          <Link href="/shop" className="eyebrow hover:opacity-60">
            View all
          </Link>
        </div>
        {spotlight.length ? (
          <ProductGrid products={spotlight} currency={s.currency} />
        ) : (
          <EmptyCatalog />
        )}
      </section>

      {featured.length > 0 && latest.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 md:px-8 pt-24">
          <h2 className="font-serif text-4xl md:text-5xl mb-8">New in</h2>
          <ProductGrid products={latest} currency={s.currency} />
        </section>
      )}
    </>
  );
}

function EmptyCatalog() {
  return (
    <div className="border border-dashed border-line py-20 text-center">
      <p className="font-serif text-3xl">The rack is empty — for now.</p>
      <p className="mt-2 text-sm text-muted">Sign in as admin and add your first product.</p>
    </div>
  );
}
