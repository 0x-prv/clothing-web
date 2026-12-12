import { Check, PackageCheck, Truck, BadgeCheck, XCircle, Wallet, RotateCcw } from "lucide-react";
import { setOrderField } from "@/app/admin/actions";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/types";
import { btnPrimary, btnSecondary } from "./ui";

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: "pending", label: "New order" },
  { key: "confirmed", label: "Confirmed" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
];

const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string; help: string; icon: typeof Check }>> = {
  pending: { to: "confirmed", label: "Confirm order", help: "Let the customer know you got it and are preparing it.", icon: BadgeCheck },
  confirmed: { to: "shipped", label: "Mark as shipped", help: "Do this when you hand the parcel to the courier.", icon: Truck },
  shipped: { to: "delivered", label: "Mark as delivered", help: "Do this when the customer has received the parcel.", icon: PackageCheck },
};

function FieldButton({
  id,
  field,
  value,
  children,
  className,
}: {
  id: string;
  field: "status" | "payment_status";
  value: string;
  children: React.ReactNode;
  className: string;
}) {
  return (
    <form action={setOrderField}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="field" value={field} />
      <input type="hidden" name="value" value={value} />
      <button type="submit" className={className}>
        {children}
      </button>
    </form>
  );
}

/** Progress steps + one obvious "next step" button. */
export function OrderProgress({ id, status }: { id: string; status: OrderStatus }) {
  const cancelled = status === "cancelled";
  const current = STEPS.findIndex((s) => s.key === status);
  const next = NEXT[status];

  return (
    <div>
      {cancelled ? (
        <p className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <XCircle className="h-4 w-4" /> This order was cancelled. Its items went back into stock.
        </p>
      ) : (
        <ol className="flex items-center">
          {STEPS.map((s, i) => {
            const done = i <= current;
            return (
              <li key={s.key} className="flex flex-1 items-center last:flex-none">
                <span className="flex flex-col items-center gap-1.5">
                  <span
                    className={`grid h-8 w-8 place-items-center rounded-full text-xs font-semibold ${done ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-400"}`}
                  >
                    {done ? <Check className="h-4 w-4" /> : i + 1}
                  </span>
                  <span className={`text-[11px] whitespace-nowrap ${done ? "text-neutral-900" : "text-neutral-400"}`}>{s.label}</span>
                </span>
                {i < STEPS.length - 1 && <span className={`mx-1 mb-5 h-0.5 flex-1 rounded ${i < current ? "bg-neutral-900" : "bg-neutral-200"}`} />}
              </li>
            );
          })}
        </ol>
      )}

      {next && (
        <div className="mt-6">
          <FieldButton id={id} field="status" value={next.to} className={`${btnPrimary} w-full py-3`}>
            <next.icon className="h-4 w-4" /> {next.label}
          </FieldButton>
          <p className="mt-2 text-center text-xs text-neutral-500">{next.help}</p>
        </div>
      )}

      <div className="mt-5 flex justify-center">
        {cancelled ? (
          <FieldButton id={id} field="status" value="pending" className="inline-flex items-center gap-1.5 text-sm text-neutral-600 hover:text-neutral-900">
            <RotateCcw className="h-3.5 w-3.5" /> Restore this order
          </FieldButton>
        ) : (
          status !== "delivered" && (
            <FieldButton id={id} field="status" value="cancelled" className="text-sm text-neutral-500 hover:text-rose-600">
              Cancel order
            </FieldButton>
          )
        )}
      </div>
    </div>
  );
}

/** Payment status with the right one-click action for the payment method. */
export function PaymentActions({ id, method, status }: { id: string; method: PaymentMethod; status: PaymentStatus }) {
  if (status === "paid") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
          <Check className="h-4 w-4" /> Paid
        </p>
        <FieldButton id={id} field="payment_status" value="pending" className="text-sm text-neutral-500 hover:text-neutral-900">
          Undo
        </FieldButton>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <FieldButton id={id} field="payment_status" value="paid" className={`${btnSecondary} w-full`}>
        <Wallet className="h-4 w-4" />
        {method === "cod" ? "Mark as paid (cash received)" : "Payment checked — mark as paid"}
      </FieldButton>
      {method !== "cod" && status !== "failed" && (
        <FieldButton id={id} field="payment_status" value="failed" className="w-full text-center text-xs text-neutral-500 hover:text-rose-600">
          Payment didn&apos;t arrive — mark as failed
        </FieldButton>
      )}
    </div>
  );
}
