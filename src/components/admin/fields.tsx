"use client";

import { useRef, useState } from "react";
import { Check, ImagePlus, Loader2 } from "lucide-react";
import type { FormState } from "@/app/admin/actions";
import { btnPrimary, btnSecondary, helpCls, inputCls, labelCls } from "./ui";
import { uploadPublicImage } from "./upload";

export function TextField({
  name,
  label,
  help,
  defaultValue,
  ...props
}: {
  name: string;
  label: string;
  help?: string;
  defaultValue?: string | number | null;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "defaultValue" | "name">) {
  return (
    <div>
      <label className={labelCls} htmlFor={name}>
        {label}
      </label>
      <input id={name} name={name} defaultValue={defaultValue ?? ""} className={inputCls} {...props} />
      {help && <p className={helpCls}>{help}</p>}
    </div>
  );
}

export function TextArea({
  name,
  label,
  help,
  defaultValue,
  rows = 3,
  ...props
}: {
  name: string;
  label: string;
  help?: string;
  defaultValue?: string | null;
  rows?: number;
} & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "defaultValue" | "name">) {
  return (
    <div>
      <label className={labelCls} htmlFor={name}>
        {label}
      </label>
      <textarea id={name} name={name} rows={rows} defaultValue={defaultValue ?? ""} className={inputCls} {...props} />
      {help && <p className={helpCls}>{help}</p>}
    </div>
  );
}

export function SelectField({
  name,
  label,
  help,
  defaultValue,
  options,
}: {
  name: string;
  label: string;
  help?: string;
  defaultValue?: string | null;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      <label className={labelCls} htmlFor={name}>
        {label}
      </label>
      <select id={name} name={name} defaultValue={defaultValue ?? ""} className={inputCls}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {help && <p className={helpCls}>{help}</p>}
    </div>
  );
}

/** Big friendly on/off switch with a label and explanation. Submits "on" when checked. */
export function Toggle({
  name,
  label,
  help,
  defaultChecked,
  onChange,
}: {
  name: string;
  label: string;
  help?: string;
  defaultChecked?: boolean;
  onChange?: (on: boolean) => void;
}) {
  const [on, setOn] = useState(!!defaultChecked);
  return (
    <label className="flex cursor-pointer items-start justify-between gap-6 rounded-xl border border-neutral-200 p-4 transition hover:border-neutral-300">
      <span>
        <span className="block text-sm font-medium text-neutral-900">{label}</span>
        {help && <span className="mt-0.5 block text-xs leading-relaxed text-neutral-500">{help}</span>}
      </span>
      <input
        type="checkbox"
        name={name}
        checked={on}
        onChange={(e) => {
          setOn(e.target.checked);
          onChange?.(e.target.checked);
        }}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-neutral-900/10 ${on ? "bg-neutral-900" : "bg-neutral-200"}`}
      >
        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-[22px]" : "translate-x-0.5"}`} />
      </span>
    </label>
  );
}

/** Upload / replace / remove one picture. The URL is submitted in a hidden input. */
export function ImageField({
  name,
  label,
  help,
  value,
  storeId,
  onBusy,
  contain,
  ratio = "aspect-[4/3]",
  maxWidth = "max-w-sm",
}: {
  name: string;
  label: string;
  help?: string;
  value: string | null;
  storeId: string;
  onBusy?: React.Dispatch<React.SetStateAction<number>>;
  contain?: boolean;
  ratio?: string;
  maxWidth?: string;
}) {
  const [url, setUrl] = useState(value ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function onFile(file?: File) {
    if (!file) return;
    setError(null);
    setLoading(true);
    onBusy?.((n) => n + 1);
    try {
      setUrl(await uploadPublicImage(file, "store-assets", storeId, 2200));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
      onBusy?.((n) => n - 1);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <span className={labelCls}>{label}</span>
      <input type="hidden" name={name} value={url} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        className={`group relative w-full ${ratio} ${maxWidth} overflow-hidden rounded-xl border border-dashed border-neutral-300 bg-neutral-50 transition hover:border-neutral-500`}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className={`absolute inset-0 h-full w-full ${contain ? "object-contain p-3" : "object-cover"}`} />
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-neutral-500">
            <ImagePlus className="h-6 w-6" strokeWidth={1.5} />
            Click to upload a picture
          </span>
        )}
        {loading && (
          <span className="absolute inset-0 grid place-items-center bg-white/70">
            <Loader2 className="h-6 w-6 animate-spin text-neutral-700" />
          </span>
        )}
      </button>
      <div className="mt-2 flex items-center gap-3 text-sm">
        {url && (
          <>
            <button type="button" onClick={() => input.current?.click()} className="text-neutral-700 underline-offset-4 hover:underline">
              Replace
            </button>
            <button type="button" onClick={() => setUrl("")} className="text-neutral-500 underline-offset-4 hover:text-rose-600 hover:underline">
              Remove
            </button>
          </>
        )}
      </div>
      {help && <p className={helpCls}>{help}</p>}
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  );
}

/** Sticky bar at the bottom of a settings form with the save button and the result. */
export function SaveBar({ state, pending, busy = 0 }: { state: FormState; pending: boolean; busy?: number }) {
  return (
    <div className="sticky bottom-4 z-10 mt-8">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-neutral-200 bg-white/95 px-5 py-3.5 shadow-[0_8px_30px_rgba(0,0,0,0.08)] backdrop-blur">
        <button type="submit" disabled={pending || busy > 0} className={btnPrimary}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {pending ? "Saving…" : busy > 0 ? "Uploading picture…" : "Save changes"}
        </button>
        {state?.error && <p className="text-sm text-rose-600">{state.error}</p>}
        {state?.ok && !pending && (
          <p className="inline-flex items-center gap-1.5 text-sm text-emerald-700">
            <Check className="h-4 w-4" /> {state.message ?? "Saved"}
          </p>
        )}
      </div>
    </div>
  );
}

export { btnPrimary, btnSecondary };
