import Link from "next/link";
import { formatMoney } from "@/lib/format";
import type { Product } from "@/lib/types";

export function ProductImage({
  src,
  alt,
  className = "",
  priority = false,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  if (!src) {
    return (
      <div className={`flex items-center justify-center bg-surface text-muted ${className}`}>
        <span className="font-serif italic text-lg px-4 text-center">{alt}</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={`object-cover bg-surface ${className}`}
    />
  );
}

export function ProductCard({ product, currency }: { product: Product; currency: string }) {
  const totalStock = (product.variants ?? []).reduce((n, v) => n + v.stock, 0);
  const soldOut = (product.variants ?? []).length > 0 && totalStock === 0;
  const onSale = product.compare_at_price != null && product.compare_at_price > product.price;

  return (
    <Link href={`/product/${product.slug}`} className="group block">
      <div className="relative aspect-[3/4] overflow-hidden">
        <ProductImage
          src={product.images[0]}
          alt={product.name}
          className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-[1.03]"
        />
        {product.images[1] && (
          <ProductImage
            src={product.images[1]}
            alt=""
            className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          />
        )}
        {(soldOut || onSale) && (
          <span className="absolute left-3 top-3 bg-paper px-2 py-1 eyebrow">
            {soldOut ? "Sold out" : "Sale"}
          </span>
        )}
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm">{product.name}</p>
          {product.category && <p className="text-xs text-muted mt-0.5">{product.category.name}</p>}
        </div>
        <p className="text-sm tabular-nums text-right whitespace-nowrap">
          {onSale && (
            <span className="text-muted line-through mr-2">{formatMoney(product.compare_at_price, currency)}</span>
          )}
          {formatMoney(product.price, currency)}
        </p>
      </div>
    </Link>
  );
}

export function ProductGrid({ products, currency }: { products: Product[]; currency: string }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 md:gap-x-6">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} currency={currency} />
      ))}
    </div>
  );
}

export function GridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 md:gap-x-6">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i}>
          <div className="aspect-[3/4] bg-surface animate-pulse" />
          <div className="mt-3 h-4 w-2/3 bg-surface animate-pulse" />
        </div>
      ))}
    </div>
  );
}
