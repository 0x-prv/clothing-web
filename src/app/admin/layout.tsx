import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { AdminNav } from "@/components/admin/nav";
import { logout } from "@/app/(store)/(auth)/actions";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <Suspense fallback={<div className="p-10 text-sm text-neutral-500">Loading…</div>}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </div>
  );
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  const [{ profile }, settings] = await Promise.all([requireAdmin(), getSettings()]);
  return (
    <div className="md:grid md:grid-cols-[240px_1fr] min-h-screen">
      <aside className="border-b md:border-b-0 md:border-r border-neutral-200 bg-neutral-50 md:sticky md:top-0 md:h-screen flex flex-col">
        <div className="px-5 h-14 flex items-center justify-between md:block md:h-auto md:py-6">
          <Link href="/admin" className="font-serif text-2xl">
            {settings.store_name}
          </Link>
          <p className="hidden md:block text-xs text-neutral-500 mt-1">Admin dashboard</p>
        </div>
        <AdminNav />
        <div className="hidden md:block mt-auto p-5 border-t border-neutral-200 text-xs text-neutral-500 space-y-2">
          <p className="truncate">{profile.email}</p>
          <div className="flex gap-4">
            <Link href="/" className="hover:text-neutral-900">
              View store ↗
            </Link>
            <form action={logout}>
              <button type="submit" className="hover:text-neutral-900">
                Log out
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main className="p-5 md:p-10 max-w-6xl w-full">{children}</main>
    </div>
  );
}
