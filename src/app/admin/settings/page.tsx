import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, STORE_ID } from "@/lib/data";
import { PageHeader } from "@/components/admin/ui";
import { StoreInfoForm } from "@/components/admin/settings-forms";
import type { StoreSettings } from "@/lib/types";

export default async function StoreInfoPage() {
  // read fresh (not cached) so the form always shows the latest values
  const supabase = await createClient();
  const { data } = await supabase.from("store_settings").select("*").eq("store_id", STORE_ID).single();
  const s = { ...DEFAULT_SETTINGS, ...(data ?? {}) } as StoreSettings;
  return (
    <>
      <PageHeader title="Store info" description="Your store's name, logo, announcement and contact details." />
      <StoreInfoForm storeId={STORE_ID} s={s} />
    </>
  );
}
