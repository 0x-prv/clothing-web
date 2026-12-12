import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { STORE_ID } from "@/lib/data";
import { PageHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";
import type { Category } from "@/lib/types";

export default async function NewProductPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("categories")
    .select("id, name, slug, sort_order")
    .eq("store_id", STORE_ID)
    .order("sort_order");

  return (
    <>
      <Link href="/admin/products" className="text-xs text-neutral-500 hover:text-neutral-900">
        ← Products
      </Link>
      <div className="mt-2">
        <PageHeader title="Add product" />
      </div>
      <ProductForm storeId={STORE_ID} categories={(data ?? []) as Category[]} />
    </>
  );
}
