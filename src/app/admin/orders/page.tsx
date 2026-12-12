import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSettings, STORE_ID } from "@/lib/data";
import { formatDate, formatMoney, ORDER_STATUSES, PAYMENT_LABELS } from "@/lib/format";
import { Card, PageHeader, StatusBadge } from "@/components/admin/ui";

const PAGE_SIZE = 25;

export default async function AdminOrders({ searchParams }: PageProps<"/admin/orders">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" && (ORDER_STATUSES as readonly string[]).includes(sp.status) ? sp.status : "";
  const q = typeof sp.q === "string" ? sp.q.replace(/[%_,()]/g, " ").trim().slice(0, 60) : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("id, order_number, customer_name, email, total, status, payment_method, payment_status, created_at", {
      count: "exact",
    })
    .eq("store_id", STORE_ID)
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status) query = query.eq("status", status);
  if (q) query = query.or(`order_number.ilike.%${q}%,customer_name.ilike.%${q}%,email.ilike.%${q}%`);

  const [{ data, count }, settings] = await Promise.all([query, getSettings()]);
  const orders = data ?? [];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const link = (patch: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    const merged = { status, q, page: undefined, ...patch } as Record<string, string | number | undefined>;
    Object.entries(merged).forEach(([k, v]) => v && params.set(k, String(v)));
    const s = params.toString();
    return s ? `/admin/orders?${s}` : "/admin/orders";
  };

  return (
    <>
      <PageHeader title="Orders" description="New orders appear here. Click an order to confirm it, ship it and mark it as paid." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {["", ...ORDER_STATUSES].map((s) => (
          <Link
            key={s || "all"}
            href={link({ status: s || undefined })}
            className={`rounded-full px-3 py-1 text-xs capitalize ${status === s ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}
          >
            {s === "pending" ? "New" : s || "All"}
          </Link>
        ))}
        <form className="ml-auto">
          {status && <input type="hidden" name="status" value={status} />}
          <input
            name="q"
            defaultValue={q}
            placeholder="Order #, name or email"
            className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm"
          />
        </form>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-neutral-500 border-b border-neutral-200">
            <tr>
              <th className="px-4 py-3 font-medium">Order</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Payment</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-neutral-50">
                <td className="px-4 py-3">
                  <Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline">
                    {o.order_number}
                  </Link>
                  <p className="text-xs text-neutral-500">{formatDate(o.created_at)}</p>
                </td>
                <td className="px-4 py-3">
                  <p>{o.customer_name}</p>
                  <p className="text-xs text-neutral-500">{o.email}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="text-xs text-neutral-500 mb-1">{PAYMENT_LABELS[o.payment_method]}</p>
                  <StatusBadge status={o.payment_status} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={o.status} />
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{formatMoney(o.total, settings.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!orders.length && <p className="py-16 text-center text-sm text-neutral-500">No orders found.</p>}
      </Card>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          {page > 1 ? <Link href={link({ page: page - 1 })}>← Newer</Link> : <span />}
          <span className="text-neutral-500">
            Page {page} of {pages}
          </span>
          {page < pages ? <Link href={link({ page: page + 1 })}>Older →</Link> : <span />}
        </div>
      )}
    </>
  );
}
