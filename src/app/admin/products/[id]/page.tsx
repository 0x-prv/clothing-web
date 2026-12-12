import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { STORE_ID } from "@/lib/data";
import { PageHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";
import type { Category, Product } from "@/lib/types";

const UUID = /^[0-9a-f-]{36}$/i;

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();

  const [{ data: product }, { data: categories }] = await Promise.all([
    supabase
      .from("products")
      .select("*, variants:product_variants(id, product_id, size, color, stock, sku, sort_order)")
      .eq("id", id)
      .eq("store_id", STORE_ID)
      .maybeSingle(),
    supabase.from("categories").select("id, name, slug, sort_order").eq("store_id", STORE_ID).order("sort_order"),
  ]);
  if (!product) notFound();

  const p = product as Product;
  p.variants = [...(p.variants ?? [])].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <>
      <div className="flex items-center justify-between">
        <Link href="/admin/products" className="text-xs text-neutral-500 hover:text-neutral-900">
          ← Products
        </Link>
        {p.is_active && (
          <Link href={`/product/${p.slug}`} target="_blank" className="text-xs text-neutral-500 hover:text-neutral-900">
            View in store ↗
          </Link>
        )}
      </div>
      <div className="mt-2">
        <PageHeader title={p.name} />
      </div>
      {sp.created === "1" && (
        <p className="mb-6 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Product created.</p>
      )}
      <ProductForm key={p.id} storeId={STORE_ID} categories={(categories ?? []) as Category[]} product={p} />
    </>
  );
}
