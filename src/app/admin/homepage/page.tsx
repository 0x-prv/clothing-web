import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, STORE_ID } from "@/lib/data";
import { PageHeader } from "@/components/admin/ui";
import { HomepageForm } from "@/components/admin/settings-forms";
import type { StoreSettings } from "@/lib/types";

export default async function HomepageSettingsPage() {
  const supabase = await createClient();
  const [{ data }, { data: categories }] = await Promise.all([
    supabase.from("store_settings").select("*").eq("store_id", STORE_ID).single(),
    supabase.from("categories").select("id, name, slug").eq("store_id", STORE_ID).order("sort_order"),
  ]);
  const s = { ...DEFAULT_SETTINGS, ...(data ?? {}) } as StoreSettings;
  return (
    <>
      <PageHeader
        title="Homepage"
        description="Choose what customers see when they open your website, from top to bottom."
        action={{ href: "/", label: "Preview homepage" }}
      />
      <HomepageForm storeId={STORE_ID} s={s} categories={(categories ?? []) as { id: string; name: string; slug: string }[]} />
    </>
  );
}
