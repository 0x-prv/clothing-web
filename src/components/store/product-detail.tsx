"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Product } from "@/lib/types";
import { ProductImage } from "./product-card";
import { useCart } from "./cart";

export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [active, setActive] = useState(0);
  if (!images.length) {
    return <ProductImage src={null} alt={name} className="w-full aspect-[3/4]" />;
  }
  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row">
      {images.length > 1 && (
        <div className="flex gap-3 md:flex-col md:w-20 overflow-x-auto">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => setActive(i)}
              className={`shrink-0 w-16 md:w-20 aspect-[3/4] overflow-hidden ring-1 ${i === active ? "ring-ink" : "ring-transparent opacity-60 hover:opacity-100"}`}
              aria-label={`View image ${i + 1}`}
            >
              <ProductImage src={src} alt="" className="h-full w-full" />
            </button>
          ))}
        </div>
      )}
      <div className="flex-1">
        <ProductImage src={images[active]} alt={name} priority className="w-full aspect-[3/4]" />
      </div>
    </div>
  );
}

export function AddToCart({ product }: { product: Product }) {
  const { add } = useCart();
  const variants = useMemo(() => product.variants ?? [], [product.variants]);
  const sizes = useMemo(() => [...new Set(variants.map((v) => v.size))], [variants]);
  const colors = useMemo(() => [...new Set(variants.map((v) => v.color).filter(Boolean))], [variants]);

  const firstInStock = variants.find((v) => v.stock > 0) ?? variants[0];
  const [size, setSize] = useState(firstInStock?.size ?? "");
  const [color, setColor] = useState(firstInStock?.color ?? "");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const variant = variants.find((v) => v.size === size && (colors.length ? v.color === color : true));
  const stock = variant?.stock ?? 0;

  if (!variants.length) {
    return <p className="text-sm text-muted">This piece isn&apos;t available to order yet.</p>;
  }

  function stockFor(s: string, c: string) {
    return variants.find((v) => v.size === s && (colors.length ? v.color === c : true))?.stock ?? 0;
  }

  function handleAdd() {
    if (!variant || stock < 1) return;
    add({
      variantId: variant.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images[0] ?? null,
      size: variant.size,
      color: variant.color,
      price: product.price,
      quantity: qty,
      maxStock: variant.stock,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  }

  return (
    <div className="space-y-6">
      {colors.length > 0 && (
        <div>
          <p className="eyebrow text-muted mb-3">
            Color <span className="text-ink normal-case tracking-normal ml-1">{color}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setColor(c);
                  setQty(1);
                }}
                className={`px-4 py-2 text-sm border ${c === color ? "border-ink" : "border-line hover:border-ink"}`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="eyebrow text-muted mb-3">Size</p>
        <div className="flex flex-wrap gap-2">
          {sizes.map((s) => {
            const out = stockFor(s, color) < 1;
            return (
              <button
                key={s}
                type="button"
                disabled={out}
                onClick={() => {
                  setSize(s);
                  setQty(1);
                }}
                className={`min-w-12 px-3 py-2 text-sm border disabled:line-through disabled:opacity-40 ${s === size ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`}
              >
                {s}
              </button>
            );
          })}
        </div>
        {variant && stock > 0 && stock <= 5 && <p className="mt-3 text-xs text-muted">Only {stock} left</p>}
      </div>

      <div className="flex gap-3">
        <div className="flex items-center border border-line">
          <button
            type="button"
            className="px-3 py-3"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            aria-label="Decrease quantity"
          >
            −
          </button>
          <span className="w-8 text-center tabular-nums text-sm">{qty}</span>
          <button
            type="button"
            className="px-3 py-3"
            onClick={() => setQty((q) => Math.min(stock || 1, q + 1))}
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>
        <button type="button" onClick={handleAdd} disabled={!variant || stock < 1} className="btn btn-solid flex-1">
          {!variant || stock < 1 ? "Sold out" : added ? "Added to bag" : "Add to bag"}
        </button>
      </div>
      {added && (
        <Link href="/cart" className="block text-center eyebrow underline underline-offset-4">
          View bag & checkout
        </Link>
      )}
    </div>
  );
}
