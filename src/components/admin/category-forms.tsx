"use client";

import { useActionState, useEffect, useRef } from "react";
import { deleteCategory, saveCategory, type FormState } from "@/app/admin/actions";
import type { Category } from "@/lib/types";
import { btnPrimary, btnSecondary, inputCls } from "./ui";

export function NewCategory() {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCategory, null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-wrap items-start gap-2">
      <input name="name" required placeholder="New category, e.g. Men" className={`${inputCls} flex-1 min-w-48`} aria-label="Category name" />
      <input name="sort_order" type="number" placeholder="Position" className={`${inputCls} w-28`} aria-label="Position (1 shows first)" />
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Adding…" : "Add category"}
      </button>
      <p className="w-full text-xs text-neutral-500">Position decides the order in the menu: 1 shows first.</p>
      {state?.error && <p className="w-full text-sm text-rose-600">{state.error}</p>}
    </form>
  );
}

export function CategoryRow({ category }: { category: Category }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCategory, null);
  return (
    <div className="p-4">
      <form action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={category.id} />
        <input name="name" defaultValue={category.name} required className={`${inputCls} flex-1 min-w-40`} aria-label="Name" />
        <input type="hidden" name="slug" defaultValue={category.slug} />
        <input
          name="sort_order"
          type="number"
          defaultValue={category.sort_order}
          className={`${inputCls} w-20`}
          aria-label="Order"
        />
        <button type="submit" disabled={pending} className={btnSecondary}>
          {pending ? "…" : state?.ok ? "Saved" : "Save"}
        </button>
        <button
          type="submit"
          formAction={deleteCategory}
          onClick={(e) => {
            if (!confirm(`Delete "${category.name}"? Products in it become uncategorized.`)) e.preventDefault();
          }}
          className="px-2 text-sm text-rose-600 hover:underline"
        >
          Delete
        </button>
      </form>
      {state?.error && <p className="mt-2 text-sm text-rose-600">{state.error}</p>}
    </div>
  );
}
