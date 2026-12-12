import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, STORE_ID } from "@/lib/data";
import { PageHeader } from "@/components/admin/ui";
import { SettingsForm, TeamForm } from "@/components/admin/settings-form";
import type { StoreSettings } from "@/lib/types";

export default async function AdminSettings() {
  // Read fresh (not cached) so the form always shows the latest values
  const supabase = await createClient();
  const [{ data }, { data: admins }, { data: categories }] = await Promise.all([
    supabase.from("store_settings").select("*").eq("store_id", STORE_ID).single(),
    supabase.from("profiles").select("id, email, full_name").eq("store_id", STORE_ID).eq("role", "admin").order("created_at"),
    supabase.from("categories").select("id, name").eq("store_id", STORE_ID).order("sort_order"),
  ]);
  const settings = { ...DEFAULT_SETTINGS, ...(data ?? {}) } as StoreSettings;

  return (
    <>
      <PageHeader title="Store settings" description="Brand, home page, contact info, shipping and payments." />
      <SettingsForm storeId={STORE_ID} settings={settings} categories={(categories ?? []) as { id: string; name: string }[]} />
      <div className="mt-10">
        <TeamForm admins={(admins ?? []) as { id: string; email: string | null; full_name: string | null }[]} />
      </div>
    </>
  );
}
