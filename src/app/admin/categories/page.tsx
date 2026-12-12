import { createClient } from "@/lib/supabase/server";
import { STORE_ID } from "@/lib/data";
import { Card, PageHeader } from "@/components/admin/ui";
import { CategoryRow, NewCategory } from "@/components/admin/category-forms";
import type { Category } from "@/lib/types";

export default async function AdminCategories() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("categories")
    .select("id, name, slug, sort_order")
    .eq("store_id", STORE_ID)
    .order("sort_order")
    .order("name");
  const categories = (data ?? []) as Category[];

  return (
    <>
      <PageHeader title="Categories" description="Groups for your products, like Men and Women. Your 3D shop floors and the shop menu use these." />
      <Card className="p-5 mb-6">
        <NewCategory />
      </Card>
      <Card className="divide-y divide-neutral-100">
        {categories.map((c) => (
          <CategoryRow key={c.id} category={c} />
        ))}
        {!categories.length && <p className="p-10 text-center text-sm text-neutral-500">No categories yet.</p>}
      </Card>
    </>
  );
}
