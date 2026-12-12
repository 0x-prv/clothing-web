import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getSettings, STORE_ID } from "@/lib/data";
import { AdminSidebar } from "@/components/admin/nav";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-screen bg-[#f6f6f4] text-neutral-900 antialiased">
      <Suspense fallback={<div className="p-10 text-sm text-neutral-500">Loading…</div>}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </div>
  );
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  const [{ profile, supabase }, settings] = await Promise.all([requireAdmin(), getSettings()]);
  const { count } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("store_id", STORE_ID)
    .eq("status", "pending");

  return (
    <>
      <AdminSidebar storeName={settings.store_name} email={profile.email} pending={count ?? 0} />
      <main className="lg:pl-64 transition-[padding] duration-300 lg:[.preview-open_&]:pr-[440px]">
        <div className="mx-auto max-w-6xl px-5 py-8 md:px-10 md:py-10">{children}</div>
      </main>
    </>
  );
}
