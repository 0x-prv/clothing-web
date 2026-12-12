"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ExternalLink, Eye, ImagePlus, Loader2, X } from "lucide-react";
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

/**
 * Sticky bar at the bottom of a settings form: save button, result, a link to the live site,
 * and a live preview panel that reloads by itself after every save.
 */
export function SaveBar({
  state,
  pending,
  busy = 0,
  previewHref = "/",
}: {
  state: FormState;
  pending: boolean;
  busy?: number;
  previewHref?: string;
}) {
  const [preview, setPreview] = useState(false);
  return (
    <>
      <div className="sticky bottom-4 z-10 mt-8">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-neutral-200 bg-white/95 px-5 py-3.5 shadow-[0_8px_30px_rgba(0,0,0,0.08)] backdrop-blur">
          <button type="submit" disabled={pending || busy > 0} className={btnPrimary}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {pending ? "Saving…" : busy > 0 ? "Uploading picture…" : "Save changes"}
          </button>
          {state?.error && <p className="text-sm text-rose-600">{state.error}</p>}
          {state?.ok && !pending && (
            <p className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-emerald-700">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4" /> {state.message ?? "Saved"}
              </span>
              <a href={previewHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-neutral-900 underline underline-offset-4">
                See it on your website <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </p>
          )}
          <button type="button" onClick={() => setPreview((v) => !v)} className={`${btnSecondary} ml-auto`}>
            <Eye className="h-4 w-4" /> {preview ? "Hide preview" : "Preview"}
          </button>
        </div>
      </div>
      {preview && <PreviewPanel href={previewHref} version={state?.savedAt ?? 0} onClose={() => setPreview(false)} />}
    </>
  );
}

/** Phone-sized live view of the website, docked to the right. Reloads when `version` changes. */
function PreviewPanel({ href, version, onClose }: { href: string; version: number; onClose: () => void }) {
  // make room for the panel so it doesn't cover the form (see `[.preview-open_&]` in the admin layout)
  useEffect(() => {
    document.body.classList.add("preview-open");
    return () => document.body.classList.remove("preview-open");
  }, []);
  return (
    <aside className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[440px] flex-col border-l border-neutral-200 bg-[#f6f6f4] shadow-2xl">
      <div className="flex items-center justify-between border-b border-neutral-200 bg-white px-5 py-3.5">
        <div>
          <p className="text-sm font-semibold">Live preview</p>
          <p className="text-xs text-neutral-500">Updates every time you save</p>
        </div>
        <div className="flex items-center gap-1">
          <a href={href} target="_blank" rel="noreferrer" className="rounded-lg p-2 text-neutral-600 hover:bg-neutral-100" aria-label="Open the website in a new tab">
            <ExternalLink className="h-4 w-4" />
          </a>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-neutral-600 hover:bg-neutral-100" aria-label="Close preview">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="flex flex-1 items-start justify-center overflow-hidden p-5">
        <div className="h-full w-[390px] max-w-full overflow-hidden rounded-[28px] border-[6px] border-neutral-900 bg-white shadow-lg">
          <iframe key={version} src={href} title="Website preview" className="h-full w-full" />
        </div>
      </div>
    </aside>
  );
}

export { btnPrimary, btnSecondary };
