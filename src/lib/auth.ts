import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** Current user + profile, or nulls when signed out. Reads cookies → call inside <Suspense>. */
export async function getSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null as Profile | null };

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, phone, role")
    .eq("id", user.id)
    .maybeSingle();

  return { supabase, user, profile: (profile as Profile | null) ?? null };
}

export async function requireUser(next = "/account") {
  const session = await getSession();
  if (!session.user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return session as typeof session & { user: NonNullable<typeof session.user> };
}

export async function requireAdmin() {
  const session = await getSession();
  if (!session.user) redirect("/login?next=/admin");
  if (session.profile?.role !== "admin") redirect("/?error=not-admin");
  return session as typeof session & {
    user: NonNullable<typeof session.user>;
    profile: Profile;
  };
}
