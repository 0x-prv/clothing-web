import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getProductBySlug, getProducts, getSettings } from "@/lib/data";
import { formatMoney } from "@/lib/format";
import { ProductGrid } from "@/components/store/product-card";
import { ProductGallery, AddToCart } from "@/components/store/product-detail";

export async function generateMetadata({ params }: PageProps<"/product/[slug]">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  return product
    ? { title: product.name, description: product.description?.slice(0, 160) || undefined }
    : { title: "Not found" };
}

export default function ProductPage({ params }: PageProps<"/product/[slug]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductContent params={params} />
    </Suspense>
  );
}

async function ProductContent({ params }: { params: PageProps<"/product/[slug]">["params"] }) {
  const { slug } = await params;
  const [product, settings] = await Promise.all([getProductBySlug(slug), getSettings()]);
  if (!product) notFound();

  const related = product.category
    ? (await getProducts({ category: product.category.slug, limit: 5 })).filter((p) => p.id !== product.id).slice(0, 4)
    : [];
  const onSale = product.compare_at_price != null && product.compare_at_price > product.price;

  return (
    <div className="mx-auto max-w-7xl px-5 md:px-8 pt-8">
      <nav className="eyebrow text-muted mb-6 flex gap-2">
        <Link href="/shop" className="hover:text-ink">
          Shop
        </Link>
        {product.category && (
          <>
            <span>/</span>
            <Link href={`/shop?category=${product.category.slug}`} className="hover:text-ink">
              {product.category.name}
            </Link>
          </>
        )}
      </nav>

      <div className="grid gap-10 md:grid-cols-12">
        <div className="md:col-span-7">
          <ProductGallery images={product.images} name={product.name} />
        </div>

        <div className="md:col-span-5 md:sticky md:top-24 self-start">
          <h1 className="font-serif text-4xl md:text-5xl leading-tight">{product.name}</h1>
          <p className="mt-3 text-lg tabular-nums">
            {onSale && (
              <span className="text-muted line-through mr-3">
                {formatMoney(product.compare_at_price, settings.currency)}
              </span>
            )}
            {formatMoney(product.price, settings.currency)}
          </p>

          <div className="mt-8">
            <AddToCart product={product} />
          </div>

          {product.description && (
            <div className="mt-10 border-t border-line pt-6">
              <p className="eyebrow text-muted mb-3">Details</p>
              <p className="text-sm leading-relaxed whitespace-pre-line">{product.description}</p>
            </div>
          )}

          <div className="mt-6 border-t border-line pt-6 text-sm text-muted space-y-1">
            <p>
              Shipping {formatMoney(settings.shipping_fee, settings.currency)}
              {settings.free_shipping_min != null &&
                ` · free over ${formatMoney(settings.free_shipping_min, settings.currency)}`}
            </p>
            <p>
              {[settings.cod_enabled && "Cash on Delivery", settings.gcash_enabled && "GCash", settings.maya_enabled && "Maya"]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="pt-24">
          <h2 className="font-serif text-4xl mb-8">You may also like</h2>
          <ProductGrid products={related} currency={settings.currency} />
        </section>
      )}
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-5 md:px-8 pt-8 grid gap-10 md:grid-cols-12">
      <div className="md:col-span-7 aspect-[3/4] bg-surface animate-pulse" />
      <div className="md:col-span-5 space-y-4">
        <div className="h-12 w-3/4 bg-surface animate-pulse" />
        <div className="h-6 w-1/4 bg-surface animate-pulse" />
      </div>
    </div>
  );
}
