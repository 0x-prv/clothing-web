import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, STORE_ID } from "@/lib/data";
import { PageHeader } from "@/components/admin/ui";
import { PaymentsForm } from "@/components/admin/settings-forms";
import type { StoreSettings } from "@/lib/types";

export default async function PaymentsPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("store_settings").select("*").eq("store_id", STORE_ID).single();
  const s = { ...DEFAULT_SETTINGS, ...(data ?? {}) } as StoreSettings;
  return (
    <>
      <PageHeader title="Payments & shipping" description="How customers pay and how much delivery costs." />
      <PaymentsForm storeId={STORE_ID} s={s} />
    </>
  );
}
