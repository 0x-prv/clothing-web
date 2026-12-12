import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSettings, STORE_ID } from "@/lib/data";
import { formatDate, formatMoney } from "@/lib/format";
import { Card, PageHeader, StatusBadge } from "@/components/admin/ui";

function daysAgoIso(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

export default async function AdminOverview() {
  const supabase = await createClient();
  const since = daysAgoIso(30);

  const [settings, recent, pending, monthOrders, productCount, lowStock] = await Promise.all([
    getSettings(),
    supabase
      .from("orders")
      .select("id, order_number, customer_name, total, status, payment_status, created_at")
      .eq("store_id", STORE_ID)
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("store_id", STORE_ID)
      .eq("status", "pending"),
    supabase
      .from("orders")
      .select("total, status")
      .eq("store_id", STORE_ID)
      .gte("created_at", since)
      .neq("status", "cancelled"),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("store_id", STORE_ID),
    supabase
      .from("product_variants")
      .select("id, size, color, stock, product:products!inner(id, name, store_id)")
      .eq("product.store_id", STORE_ID)
      .lte("stock", 3)
      .order("stock")
      .limit(8),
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

  const stats = [
    { label: "Pending orders", value: String(pending.count ?? 0), href: "/admin/orders?status=pending" },
    { label: "Orders (30 days)", value: String(monthOrders.data?.length ?? 0), href: "/admin/orders" },
    { label: "Sales (30 days)", value: formatMoney(revenue, c), href: "/admin/orders" },
    { label: "Products", value: String(productCount.count ?? 0), href: "/admin/products" },
  ];

  return (
    <>
      <PageHeader title="Overview" description="What's happening in your store." />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href}>
            <Card className="p-5 hover:border-neutral-400 transition-colors">
              <p className="text-xs text-neutral-500">{s.label}</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums">{s.value}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
            <h2 className="text-sm font-medium">Recent orders</h2>
            <Link href="/admin/orders" className="text-xs text-neutral-500 hover:text-neutral-900">
              View all
            </Link>
          </div>
          {recent.data?.length ? (
            <ul className="divide-y divide-neutral-100">
              {recent.data.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="flex items-center gap-4 px-5 py-3 text-sm hover:bg-neutral-50">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{o.order_number}</p>
                      <p className="text-xs text-neutral-500 truncate">
                        {o.customer_name} · {formatDate(o.created_at)}
                      </p>
                    </div>
                    <StatusBadge status={o.status} />
                    <p className="w-24 text-right tabular-nums">{formatMoney(o.total, c)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-sm text-neutral-500 text-center">No orders yet.</p>
          )}
        </Card>

        <Card>
          <div className="px-5 py-4 border-b border-neutral-200">
            <h2 className="text-sm font-medium">Low stock</h2>
          </div>
          {low.length ? (
            <ul className="divide-y divide-neutral-100">
              {low.map((v) => (
                <li key={v.id}>
                  <Link href={`/admin/products/${v.product.id}`} className="flex justify-between gap-3 px-5 py-3 text-sm hover:bg-neutral-50">
                    <span className="truncate">
                      {v.product.name}
                      <span className="text-neutral-500"> · {[v.size, v.color].filter(Boolean).join(" / ")}</span>
                    </span>
                    <span className={`tabular-nums ${v.stock === 0 ? "text-rose-600" : "text-amber-600"}`}>{v.stock}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-sm text-neutral-500 text-center">All stocked up.</p>
          )}
        </Card>
      </div>
    </>
  );
}
