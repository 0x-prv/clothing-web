"use client";

import { useActionState, useRef, useState } from "react";
import { deleteProduct, saveProduct, type FormState } from "@/app/admin/actions";
import type { Category, Product } from "@/lib/types";
import { slugify } from "@/lib/format";
import { btnPrimary, btnSecondary, Card, inputCls, labelCls } from "./ui";
import { uploadPublicImage } from "./upload";

type VariantRow = { key: string; id?: string; size: string; color: string; stock: number; sku: string };

const QUICK_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
let keySeq = 0;
const newKey = () => `v${++keySeq}`;

export function ProductForm({
  storeId,
  categories,
  product,
}: {
  storeId: string;
  categories: Category[];
  product?: Product;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProduct, null);
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!product);
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [variants, setVariants] = useState<VariantRow[]>(
    product?.variants?.length
      ? product.variants.map((v) => ({ key: newKey(), id: v.id, size: v.size, color: v.color, stock: v.stock, sku: v.sku ?? "" }))
      : [{ key: newKey(), size: "One Size", color: "", stock: 0, sku: "" }],
  );
  const fileInput = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploadError(null);
    const list = Array.from(files).slice(0, 12 - images.length);
    setUploading((n) => n + list.length);
    // one at a time keeps memory low on phones
    for (const file of list) {
      try {
        const url = await uploadPublicImage(file, "product-images", storeId);
        setImages((prev) => [...prev, url]);
      } catch (e) {
        setUploadError(`Couldn't upload ${file.name}: ${(e as Error).message}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileInput.current) fileInput.current.value = "";
  }

  function moveImage(i: number, dir: -1 | 1) {
    setImages((prev) => {
      const next = [...prev];
      const j = i + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  function updateVariant(key: string, patch: Partial<VariantRow>) {
    setVariants((prev) => prev.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  }

  function addQuickSizes() {
    setVariants((prev) => {
      const color = prev[0]?.color ?? "";
      const existing = new Set(prev.map((v) => `${v.size}|${v.color}`));
      const base = prev.filter((v) => !(v.size === "One Size" && !v.id && v.stock === 0));
      const added = QUICK_SIZES.filter((s) => !existing.has(`${s}|${color}`)).map((s) => ({
        key: newKey(),
        size: s,
        color,
        stock: 0,
        sku: "",
      }));
      return [...base, ...added];
    });
  }

  function submit(fd: FormData) {
    fd.set("images", JSON.stringify(images));
    fd.set(
      "variants",
      JSON.stringify(variants.map(({ id, size, color, stock, sku }) => ({ id, size, color, stock, sku }))),
    );
    action(fd);
  }

  return (
    <form action={submit} className="grid gap-6 lg:grid-cols-3">
      {product && <input type="hidden" name="id" value={product.id} />}

      <div className="lg:col-span-2 space-y-6">
        <Card className="p-5 space-y-4">
          <div>
            <label className={labelCls} htmlFor="name">
              Name *
            </label>
            <input
              id="name"
              name="name"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              className={inputCls}
              placeholder="e.g. Linen Relaxed Shirt"
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="slug">
              URL
            </label>
            <div className="flex items-center rounded-md border border-neutral-300 focus-within:border-neutral-900">
              <span className="pl-3 text-sm text-neutral-400">/product/</span>
              <input
                id="slug"
                name="slug"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(slugify(e.target.value));
                }}
                className="flex-1 bg-transparent px-1 py-2 text-sm outline-none"
              />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="description">
              Description
            </label>
            <textarea
              id="description"
              name="description"
              rows={6}
              defaultValue={product?.description ?? ""}
              className={inputCls}
              placeholder="Fabric, fit, care instructions, measurements…"
            />
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium">Photos</h2>
            <span className="text-xs text-neutral-500">First photo is the cover · up to 12</span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
            {images.map((src, i) => (
              <div key={src} className="group relative aspect-[3/4] overflow-hidden rounded-md bg-neutral-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-cover" />
                {i === 0 && (
                  <span className="absolute left-1.5 top-1.5 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-medium">
                    Cover
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/55 p-1 text-white text-xs opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <button type="button" onClick={() => moveImage(i, -1)} className="px-2" aria-label="Move left">
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((x) => x !== src))}
                    className="px-2"
                  >
                    Remove
                  </button>
                  <button type="button" onClick={() => moveImage(i, 1)} className="px-2" aria-label="Move right">
                    →
                  </button>
                </div>
              </div>
            ))}
            {Array.from({ length: uploading }).map((_, i) => (
              <div key={`u${i}`} className="aspect-[3/4] rounded-md bg-neutral-100 animate-pulse" />
            ))}
            {images.length + uploading < 12 && (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="aspect-[3/4] rounded-md border-2 border-dashed border-neutral-300 text-sm text-neutral-500 hover:border-neutral-500 hover:text-neutral-800"
              >
                + Add photos
              </button>
            )}
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => onFiles(e.target.files)}
          />
          {uploadError && <p className="mt-3 text-sm text-rose-600">{uploadError}</p>}
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-medium">Sizes, colors & stock</h2>
            <button type="button" onClick={addQuickSizes} className="text-xs text-neutral-600 underline hover:text-neutral-900">
              Add XS–XXL
            </button>
          </div>
          <div className="space-y-2">
            <div className="hidden sm:grid grid-cols-[1fr_1fr_90px_1fr_32px] gap-2 text-xs text-neutral-500">
              <span>Size</span>
              <span>Color (optional)</span>
              <span>Stock</span>
              <span>SKU (optional)</span>
              <span />
            </div>
            {variants.map((v) => (
              <div key={v.key} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_90px_1fr_32px] gap-2 border-b border-neutral-100 pb-2 sm:border-0 sm:pb-0">
                <input
                  value={v.size}
                  onChange={(e) => updateVariant(v.key, { size: e.target.value })}
                  className={inputCls}
                  placeholder="Size"
                  aria-label="Size"
                />
                <input
                  value={v.color}
                  onChange={(e) => updateVariant(v.key, { color: e.target.value })}
                  className={inputCls}
                  placeholder="Color"
                  aria-label="Color"
                />
                <input
                  type="number"
                  min={0}
                  value={v.stock}
                  onChange={(e) => updateVariant(v.key, { stock: Math.max(0, Number(e.target.value) || 0) })}
                  className={inputCls}
                  aria-label="Stock"
                />
                <input
                  value={v.sku}
                  onChange={(e) => updateVariant(v.key, { sku: e.target.value })}
                  className={inputCls}
                  placeholder="SKU"
                  aria-label="SKU"
                />
                <button
                  type="button"
                  onClick={() => setVariants((prev) => (prev.length > 1 ? prev.filter((x) => x.key !== v.key) : prev))}
                  disabled={variants.length === 1}
                  className="text-neutral-400 hover:text-rose-600 disabled:opacity-30"
                  aria-label="Remove variant"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              setVariants((prev) => [...prev, { key: newKey(), size: "", color: prev.at(-1)?.color ?? "", stock: 0, sku: "" }])
            }
            className={`${btnSecondary} mt-4`}
          >
            + Add variant
          </button>
        </Card>
      </div>

      <div className="space-y-6">
        <Card className="p-5 space-y-4">
          <label className="flex items-center justify-between text-sm">
            Visible in store
            <input type="checkbox" name="is_active" defaultChecked={product?.is_active ?? true} className="h-4 w-4 accent-neutral-900" />
          </label>
          <label className="flex items-center justify-between text-sm">
            Featured on home page
            <input type="checkbox" name="is_featured" defaultChecked={product?.is_featured ?? false} className="h-4 w-4 accent-neutral-900" />
          </label>
        </Card>

        <Card className="p-5 space-y-4">
          <div>
            <label className={labelCls} htmlFor="price">
              Price (₱) *
            </label>
            <input id="price" name="price" type="number" min={0} step="0.01" required defaultValue={product?.price ?? ""} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="compare_at_price">
              Compare-at price (shows as sale)
            </label>
            <input
              id="compare_at_price"
              name="compare_at_price"
              type="number"
              min={0}
              step="0.01"
              defaultValue={product?.compare_at_price ?? ""}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="category_id">
              Category
            </label>
            <select id="category_id" name="category_id" defaultValue={product?.category_id ?? ""} className={inputCls}>
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </Card>

        {state?.error && <p className="rounded-md bg-rose-50 px-4 py-3 text-sm text-rose-700">{state.error}</p>}
        {state?.ok && <p className="rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{state.message}</p>}

        <button type="submit" disabled={pending || uploading > 0} className={`${btnPrimary} w-full`}>
          {pending ? "Saving…" : uploading > 0 ? "Uploading photos…" : product ? "Save changes" : "Create product"}
        </button>

        {product && (
          <button
            type="submit"
            formAction={deleteProduct}
            formNoValidate
            onClick={(e) => {
              if (!confirm(`Delete "${product.name}"? This can't be undone.`)) e.preventDefault();
            }}
            className="w-full text-sm text-rose-600 hover:underline"
          >
            Delete product
          </button>
        )}
      </div>
    </form>
  );
}
