"use client";

import { useActionState } from "react";
import { updateOrder, type FormState } from "@/app/admin/actions";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/format";
import { btnPrimary, inputCls, labelCls } from "./ui";

export function OrderStatusForm({ id, status, paymentStatus }: { id: string; status: string; paymentStatus: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateOrder, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <div>
        <label className={labelCls} htmlFor="status">
          Order status
        </label>
        <select id="status" name="status" defaultValue={status} className={`${inputCls} capitalize`}>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelCls} htmlFor="payment_status">
          Payment status
        </label>
        <select id="payment_status" name="payment_status" defaultValue={paymentStatus} className={`${inputCls} capitalize`}>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <p className="text-xs text-neutral-500">Cancelling an order puts its items back in stock.</p>
      {state?.error && <p className="text-sm text-rose-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700">{state.message}</p>}
      <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}
