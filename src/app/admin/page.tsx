import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  ExternalLink,
  PanelsTopLeft,
  Plus,
  Shirt,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { getSettings, STORE_ID } from "@/lib/data";
import { formatDate, formatMoney } from "@/lib/format";
import { Card, EmptyState, StatCard, StatusBadge } from "@/components/admin/ui";
import { SampleProducts } from "@/components/admin/sample-products";
import { SAMPLE_PREFIX } from "@/lib/demo-catalog";

function daysAgoIso(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-PH", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Manila" }).format(new Date()),
  );
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

const QUICK = [
  { href: "/admin/products/new", label: "Add a product", icon: Plus, primary: true },
  { href: "/admin/orders?status=pending", label: "Orders to handle", icon: ShoppingBag },
  { href: "/admin/homepage", label: "Edit homepage", icon: PanelsTopLeft },
  { href: "/", label: "View my store", icon: ExternalLink },
];

export default async function AdminDashboard() {
  const [{ profile }, supabase] = await Promise.all([requireAdmin(), createClient()]);
  const since = daysAgoIso(30);
  const hello = greeting();

  const [settings, recent, pending, monthOrders, productCount, categoryCount, lowStock, sampleCount] = await Promise.all([
    getSettings(),
    supabase
      .from("orders")
      .select("id, order_number, customer_name, total, status, payment_status, created_at")
      .eq("store_id", STORE_ID)
      .order("created_at", { ascending: false })
      .limit(6),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("store_id", STORE_ID).eq("status", "pending"),
    supabase.from("orders").select("total").eq("store_id", STORE_ID).gte("created_at", since).neq("status", "cancelled"),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("store_id", STORE_ID),
    supabase.from("categories").select("id", { count: "exact", head: true }).eq("store_id", STORE_ID),
    supabase
      .from("product_variants")
      .select("id, size, color, stock, product:products!inner(id, name, store_id)")
      .eq("product.store_id", STORE_ID)
      .lte("stock", 3)
      .order("stock")
      .limit(6),
    supabase
      .from("products")
      .select("id", { count: "exact", head: true })
      .eq("store_id", STORE_ID)
      .like("slug", `${SAMPLE_PREFIX}%`),
  ]);

  const c = settings.currency;
  const revenue = (monthOrders.data ?? []).reduce((n, o) => n + Number(o.total), 0);
  const low = (lowStock.data ?? []) as unknown as {
    id: string;
    size: string;
    color: string;
    stock: number;
    product: { id: string; name: string };
  }[];

  const steps = [
    { done: settings.store_name !== "Mersa" || !!settings.logo_url, label: "Add your store name and logo", href: "/admin/settings" },
    { done: (categoryCount.count ?? 0) > 0, label: "Create categories (e.g. Men, Women)", href: "/admin/categories" },
    { done: (productCount.count ?? 0) > 0, label: "Add your first product", href: "/admin/products/new" },
    { done: !!settings.floor1_category_id, label: "Choose the clothes for each floor of your 3D shop", href: "/admin/homepage" },
    { done: !!(settings.contact_email || settings.contact_phone), label: "Add your contact details", href: "/admin/settings" },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const firstName = profile.full_name?.split(" ")[0];

  return (
    <>
      <div className="mb-8">
        <h1 className="text-[28px] font-semibold tracking-tight">
          {hello}
          {firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mt-1.5 text-[15px] text-neutral-500">Here&apos;s what&apos;s happening in {settings.store_name}.</p>
      </div>

      <div className="mb-8">
        <SampleProducts sampleCount={sampleCount.count ?? 0} />
      </div>

      {doneCount < steps.length && (
        <Card className="mb-8 p-6 md:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold">Get your store ready</h2>
              <p className="mt-0.5 text-sm text-neutral-500">
                {doneCount} of {steps.length} done — finish these and you&apos;re ready to sell.
              </p>
            </div>
            <div className="h-2 w-40 overflow-hidden rounded-full bg-neutral-100">
              <div className="h-full rounded-full bg-neutral-900" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
            </div>
          </div>
          <ul className="mt-5 divide-y divide-neutral-100">
            {steps.map((s) => (
              <li key={s.label}>
                <Link href={s.href} className="group flex items-center gap-3 py-3 text-sm">
                  {s.done ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" strokeWidth={1.75} />
                  ) : (
                    <Circle className="h-5 w-5 text-neutral-300" strokeWidth={1.75} />
                  )}
                  <span className={`flex-1 ${s.done ? "text-neutral-400 line-through" : "text-neutral-900"}`}>{s.label}</span>
                  {!s.done && (
                    <ArrowRight className="h-4 w-4 text-neutral-400 transition group-hover:translate-x-0.5 group-hover:text-neutral-900" />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {QUICK.map(({ href, label, icon: Icon, primary }) => (
          <Link
            key={href}
            href={href}
            target={href === "/" ? "_blank" : undefined}
            className={`flex items-center gap-3 rounded-2xl px-4 py-4 text-sm font-medium transition ${
              primary
                ? "bg-neutral-900 text-white hover:bg-neutral-700"
                : "border border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400"
            }`}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
            {label}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Orders to handle" value={String(pending.count ?? 0)} hint="New orders waiting for you" icon={ShoppingBag} href="/admin/orders?status=pending" />
        <StatCard label="Sales (last 30 days)" value={formatMoney(revenue, c)} hint={`${monthOrders.data?.length ?? 0} orders`} icon={Wallet} href="/admin/orders" />
        <StatCard label="Products" value={String(productCount.count ?? 0)} hint="In your store" icon={Shirt} href="/admin/products" />
        <StatCard label="Running low" value={String(low.length)} hint="Sizes with 3 or fewer left" icon={AlertTriangle} href="/admin/products" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-neutral-100 px-6 py-4">
            <h2 className="text-sm font-semibold">Latest orders</h2>
            <Link href="/admin/orders" className="text-sm text-neutral-500 hover:text-neutral-900">
              See all
            </Link>
          </div>
          {recent.data?.length ? (
            <ul className="divide-y divide-neutral-100">
              {recent.data.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="flex items-center gap-4 px-6 py-3.5 text-sm hover:bg-neutral-50">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{o.customer_name}</p>
                      <p className="truncate text-xs text-neutral-500">
                        {o.order_number} · {formatDate(o.created_at)}
                      </p>
                    </div>
                    <StatusBadge status={o.status} />
                    <p className="hidden w-24 text-right tabular-nums sm:block">{formatMoney(o.total, c)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={ShoppingBag} title="No orders yet" text="When someone buys from your store, it shows up here." />
          )}
        </Card>

        <Card className="min-w-0">
          <div className="border-b border-neutral-100 px-6 py-4">
            <h2 className="text-sm font-semibold">Running low on stock</h2>
          </div>
          {low.length ? (
            <ul className="divide-y divide-neutral-100">
              {low.map((v) => (
                <li key={v.id}>
                  <Link href={`/admin/products/${v.product.id}`} className="flex items-center justify-between gap-3 px-6 py-3.5 text-sm hover:bg-neutral-50">
                    <span className="min-w-0 truncate">
                      {v.product.name}
                      <span className="text-neutral-500"> · {[v.size, v.color].filter(Boolean).join(" / ")}</span>
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${v.stock === 0 ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>
                      {v.stock === 0 ? "Sold out" : `${v.stock} left`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Shirt} title="All stocked up" text="Nothing is running low right now." />
          )}
        </Card>
      </div>
    </>
  );
}
