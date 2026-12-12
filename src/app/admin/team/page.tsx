import { createClient } from "@/lib/supabase/server";
import { STORE_ID } from "@/lib/data";
import { PageHeader } from "@/components/admin/ui";
import { TeamForm } from "@/components/admin/settings-forms";

export default async function TeamPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, email, full_name")
    .eq("store_id", STORE_ID)
    .eq("role", "admin")
    .order("created_at");
  return (
    <>
      <PageHeader title="Team" description="People who can open this dashboard and manage your store." />
      <TeamForm admins={(data ?? []) as { id: string; email: string | null; full_name: string | null }[]} />
    </>
  );
}
