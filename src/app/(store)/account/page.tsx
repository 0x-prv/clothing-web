import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getSettings, STORE_ID } from "@/lib/data";
import { formatDate, formatMoney, statusTone } from "@/lib/format";
import type { Order } from "@/lib/types";
import { logout } from "../(auth)/actions";
import { ProfileForm } from "@/components/store/profile-form";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 md:px-8 pt-12">
      <Suspense fallback={<div className="h-96 bg-surface animate-pulse" />}>
        <AccountContent />
      </Suspense>
    </div>
  );
}

async function AccountContent() {
  const { supabase, user, profile } = await requireUser("/account");
  const [{ data }, settings] = await Promise.all([
    supabase
      .from("orders")
      .select("id, order_number, status, payment_status, total, created_at")
      .eq("store_id", STORE_ID)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    getSettings(),
  ]);
  const orders = (data ?? []) as Pick<Order, "id" | "order_number" | "status" | "payment_status" | "total" | "created_at">[];

  return (
    <>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-muted">Account</p>
          <h1 className="mt-3 font-serif text-5xl">Hello, {profile?.full_name?.split(" ")[0] || "there"}</h1>
        </div>
        <form action={logout}>
          <button type="submit" className="eyebrow text-muted hover:text-ink">
            Log out
          </button>
        </form>
      </div>

      <div className="mt-12 grid gap-12 md:grid-cols-12">
        <section className="md:col-span-8">
          <h2 className="eyebrow text-muted mb-4">Orders</h2>
          {orders.length ? (
            <ul className="divide-y divide-line border-y border-line">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/order/${o.id}`} className="flex items-center justify-between gap-4 py-4 hover:opacity-70">
                    <div>
                      <p className="text-sm">{o.order_number}</p>
                      <p className="text-xs text-muted">{formatDate(o.created_at)}</p>
                    </div>
                    <span className={`px-2 py-0.5 text-xs capitalize ring-1 ring-inset ${statusTone(o.status)}`}>
                      {o.status}
                    </span>
                    <p className="text-sm tabular-nums">{formatMoney(o.total, settings.currency)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="border border-dashed border-line py-14 text-center">
              <p className="text-sm text-muted">No orders yet.</p>
              <Link href="/shop" className="btn btn-solid mt-6">
                Start shopping
              </Link>
            </div>
          )}
        </section>

        <section className="md:col-span-4">
          <h2 className="eyebrow text-muted mb-4">Details</h2>
          <ProfileForm email={user.email ?? ""} fullName={profile?.full_name ?? ""} phone={profile?.phone ?? ""} />
        </section>
      </div>
    </>
  );
}
