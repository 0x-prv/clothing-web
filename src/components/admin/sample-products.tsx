"use client";

import { useActionState } from "react";
import { Check, Loader2, Shirt, Trash2 } from "lucide-react";
import { addSampleProducts, removeSampleProducts, type FormState } from "@/app/admin/actions";
import { btnPrimary, btnSecondary, Card } from "./ui";

/** One-click demo catalogue: shows a client the finished store, removable before launch. */
export function SampleProducts({ sampleCount }: { sampleCount: number }) {
  const [addState, add, adding] = useActionState<FormState, FormData>(addSampleProducts, null);
  const [removeState, remove, removing] = useActionState<FormState, FormData>(removeSampleProducts, null);
  const state = removeState?.savedAt && (!addState?.savedAt || removeState.savedAt > addState.savedAt) ? removeState : addState;
  const has = sampleCount > 0;

  return (
    <Card className="p-6 md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex items-start gap-3 max-w-xl">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-neutral-900 text-white">
            <Shirt className="h-5 w-5" strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="text-base font-semibold">{has ? `Sample T-shirts are in your store (${sampleCount})` : "See your store with clothes in it"}</h2>
            <p className="mt-0.5 text-sm leading-relaxed text-neutral-500">
              {has
                ? "They fill the 3D shop, homepage and shop pages. Remove them before you start selling your own products."
                : "Add 52 sample T-shirts (Men and Women, with sizes and stock) to preview the finished store. You can remove them anytime."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!has && (
            <form action={add}>
              <button type="submit" disabled={adding} className={btnPrimary}>
                {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shirt className="h-4 w-4" />}
                {adding ? "Adding…" : "Add sample T-shirts"}
              </button>
            </form>
          )}
          {has && (
            <form
              action={remove}
              onSubmit={(e) => {
                if (!confirm("Remove all sample products from your store?")) e.preventDefault();
              }}
            >
              <button type="submit" disabled={removing} className={btnSecondary}>
                {removing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                {removing ? "Removing…" : "Remove sample products"}
              </button>
            </form>
          )}
          {has && (
            <a href="/" target="_blank" rel="noreferrer" className={btnPrimary}>
              View my store
            </a>
          )}
        </div>
      </div>
      {state?.error && <p className="mt-4 text-sm text-rose-600">{state.error}</p>}
      {state?.ok && (
        <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-emerald-700">
          <Check className="h-4 w-4" /> {state.message}
        </p>
      )}
    </Card>
  );
}
