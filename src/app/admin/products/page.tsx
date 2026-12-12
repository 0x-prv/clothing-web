import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSettings, STORE_ID } from "@/lib/data";
import { formatMoney } from "@/lib/format";
import { Card, PageHeader } from "@/components/admin/ui";
import { toggleProduct } from "../actions";
import { ProductImage } from "@/components/store/product-card";

export default async function AdminProducts({ searchParams }: PageProps<"/admin/products">) {
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.replace(/[%_,()]/g, " ").trim() : "";
  const supabase = await createClient();

  let query = supabase
    .from("products")
    .select("id, name, slug, price, images, is_active, is_featured, category:categories(name), variants:product_variants(stock)")
    .eq("store_id", STORE_ID)
    .order("created_at", { ascending: false });
  if (search) query = query.ilike("name", `%${search}%`);

  const [{ data }, settings] = await Promise.all([query, getSettings()]);
  const products = (data ?? []) as unknown as {
    id: string;
    name: string;
    slug: string;
    price: number;
    images: string[];
    is_active: boolean;
    is_featured: boolean;
    category: { name: string } | null;
    variants: { stock: number }[];
  }[];

  return (
    <>
      <PageHeader
        title="Products"
        description="Add, edit and hide the clothes you sell."
        action={{ href: "/admin/products/new", label: "+ Add product" }}
      />

      <form className="mb-4 max-w-sm">
        <input
          name="q"
          defaultValue={search}
          placeholder="Search products…"
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
        />
      </form>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-neutral-500 border-b border-neutral-200">
            <tr>
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Price</th>
              <th className="px-4 py-3 font-medium">Stock</th>
              <th className="px-4 py-3 font-medium">Visible</th>
              <th className="px-4 py-3 font-medium">Featured</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {products.map((p) => {
              const stock = p.variants.reduce((n, v) => n + v.stock, 0);
              return (
                <tr key={p.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                      <ProductImage src={p.images[0]} alt="" className="h-12 w-10 rounded shrink-0 text-[0px]" />
                      <span>
                        <span className="font-medium block">{p.name}</span>
                        <span className="text-xs text-neutral-500">{p.category?.name ?? "Uncategorized"}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{formatMoney(p.price, settings.currency)}</td>
                  <td className={`px-4 py-3 tabular-nums ${stock === 0 ? "text-rose-600" : ""}`}>{stock}</td>
                  <td className="px-4 py-3">
                    <Toggle id={p.id} field="is_active" value={p.is_active} />
                  </td>
                  <td className="px-4 py-3">
                    <Toggle id={p.id} field="is_featured" value={p.is_featured} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!products.length && (
          <div className="py-16 text-center text-sm text-neutral-500">
            {search ? "No products match your search." : "No products yet."}{" "}
            <Link href="/admin/products/new" className="text-neutral-900 underline">
              Add your first product
            </Link>
          </div>
        )}
      </Card>
    </>
  );
}

function Toggle({ id, field, value }: { id: string; field: string; value: boolean }) {
  return (
    <form action={toggleProduct}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="field" value={field} />
      <input type="hidden" name="value" value={String(!value)} />
      <button
        type="submit"
        aria-label={`Toggle ${field}`}
        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${value ? "bg-neutral-900" : "bg-neutral-300"}`}
      >
        <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${value ? "translate-x-4" : "translate-x-0.5"}`} />
      </button>
    </form>
  );
}
