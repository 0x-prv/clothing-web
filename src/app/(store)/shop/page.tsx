import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { getCategories, getProducts, getSettings, type ProductQuery } from "@/lib/data";
import { GridSkeleton, ProductGrid } from "@/components/store/product-card";

export const metadata: Metadata = { title: "Shop" };

const SORTS = [
  { value: "new", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
] as const;

type Search = { category?: string; sort?: string; q?: string };

function hrefWith(current: Search, patch: Partial<Search>) {
  const next = { ...current, ...patch };
  const params = new URLSearchParams();
  Object.entries(next).forEach(([k, v]) => {
    if (v) params.set(k, v);
  });
  const qs = params.toString();
  return qs ? `/shop?${qs}` : "/shop";
}

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <div className="mx-auto max-w-7xl px-5 md:px-8 pt-12">
      <Suspense fallback={<ShopSkeleton />}>
        <ShopContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ShopContent({ searchParams }: { searchParams: PageProps<"/shop">["searchParams"] }) {
  const raw = await searchParams;
  const current: Search = {
    category: typeof raw.category === "string" ? raw.category : undefined,
    sort: typeof raw.sort === "string" ? raw.sort : undefined,
    q: typeof raw.q === "string" ? raw.q.slice(0, 60) : undefined,
  };
  const sort = (SORTS.find((s) => s.value === current.sort)?.value ?? "new") as ProductQuery["sort"];

  const [settings, categories, products] = await Promise.all([
    getSettings(),
    getCategories(),
    getProducts({ category: current.category, sort, q: current.q }),
  ]);
  const activeCategory = categories.find((c) => c.slug === current.category);

  return (
    <>
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow text-muted">{products.length} pieces</p>
          <h1 className="mt-3 font-serif text-5xl md:text-6xl">{activeCategory?.name ?? "All pieces"}</h1>
        </div>
        <form action="/shop" className="flex gap-2 w-full md:w-80">
          {current.category && <input type="hidden" name="category" value={current.category} />}
          {current.sort && <input type="hidden" name="sort" value={current.sort} />}
          <input
            name="q"
            defaultValue={current.q}
            placeholder="Search"
            className="field"
            aria-label="Search products"
          />
        </form>
      </div>

      <div className="mt-8 mb-10 flex flex-col gap-4 border-y border-line py-4 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-5 overflow-x-auto">
          <Link
            href={hrefWith(current, { category: undefined })}
            className={`eyebrow whitespace-nowrap ${!current.category ? "underline underline-offset-4" : "text-muted hover:text-ink"}`}
          >
            All
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={hrefWith(current, { category: c.slug })}
              className={`eyebrow whitespace-nowrap ${current.category === c.slug ? "underline underline-offset-4" : "text-muted hover:text-ink"}`}
            >
              {c.name}
            </Link>
          ))}
        </div>
        <div className="flex gap-5">
          {SORTS.map((s) => (
            <Link
              key={s.value}
              href={hrefWith(current, { sort: s.value === "new" ? undefined : s.value })}
              className={`eyebrow whitespace-nowrap ${sort === s.value ? "underline underline-offset-4" : "text-muted hover:text-ink"}`}
            >
              {s.label}
            </Link>
          ))}
        </div>
      </div>

      {products.length ? (
        <ProductGrid products={products} currency={settings.currency} />
      ) : (
        <div className="py-24 text-center">
          <p className="font-serif text-3xl">Nothing here yet.</p>
          <Link href="/shop" className="mt-4 inline-block eyebrow underline underline-offset-4">
            Clear filters
          </Link>
        </div>
      )}
    </>
  );
}

function ShopSkeleton() {
  return (
    <>
      <div className="h-24" />
      <div className="mt-8 mb-10 h-14 border-y border-line" />
      <GridSkeleton />
    </>
  );
}
