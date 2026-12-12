"use client";

import { useActionState, useRef, useState } from "react";
import { saveSettings, setAdminRole, type FormState } from "@/app/admin/actions";
import type { StoreSettings } from "@/lib/types";
import { btnPrimary, btnSecondary, Card, inputCls, labelCls } from "./ui";
import { uploadPublicImage } from "./upload";

export function SettingsForm({
  storeId,
  settings: s,
  categories,
}: {
  storeId: string;
  settings: StoreSettings;
  categories: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSettings, null);
  const [busy, setBusy] = useState(0);

  return (
    <form action={action} className="space-y-6 max-w-3xl">
      <Section title="Brand">
        <Grid>
          <Text name="store_name" label="Store name *" defaultValue={s.store_name} required />
          <Text name="tagline" label="Tagline" defaultValue={s.tagline} />
        </Grid>
        <Grid>
          <ImageField name="logo_url" label="Logo (optional — replaces the store name in the header)" value={s.logo_url} storeId={storeId} onBusy={setBusy} />
          <div className="grid grid-cols-2 gap-4">
            <Color name="primary_color" label="Text & buttons" defaultValue={s.primary_color} />
            <Color name="background_color" label="Background" defaultValue={s.background_color} />
          </div>
        </Grid>
      </Section>

      <Section title="Home page">
        <Text name="announcement" label="Announcement bar (leave empty to hide)" defaultValue={s.announcement} />
        <Text name="hero_title" label="Hero headline" defaultValue={s.hero_title} />
        <Text name="hero_subtitle" label="Hero text" defaultValue={s.hero_subtitle} />
        <ImageField name="hero_image_url" label="Hero image" value={s.hero_image_url} storeId={storeId} onBusy={setBusy} />
      </Section>

      <Section title="3D shop (home page hero)">
        <Check name="shop3d_enabled" label="Show the 3D shop on the home page" defaultChecked={s.shop3d_enabled} />
        <p className="text-xs text-neutral-500">
          Each floor shows the products of one category. Until a floor has products, the shop shows sample clothes. Tip: photos
          with a transparent background (PNG) look best on the racks.
        </p>
        <Floor n={1} label={s.floor1_label} categoryId={s.floor1_category_id} categories={categories} />
        <Floor n={2} label={s.floor2_label} categoryId={s.floor2_category_id} categories={categories} />
      </Section>

      <Section title="Contact & socials">
        <Grid>
          <Text name="contact_email" label="Email" type="email" defaultValue={s.contact_email} />
          <Text name="contact_phone" label="Phone" defaultValue={s.contact_phone} />
        </Grid>
        <Text name="address" label="Address" defaultValue={s.address} />
        <Grid cols={3}>
          <Text name="facebook_url" label="Facebook URL" type="url" defaultValue={s.facebook_url} placeholder="https://" />
          <Text name="instagram_url" label="Instagram URL" type="url" defaultValue={s.instagram_url} placeholder="https://" />
          <Text name="tiktok_url" label="TikTok URL" type="url" defaultValue={s.tiktok_url} placeholder="https://" />
        </Grid>
      </Section>

      <Section title="Shipping">
        <Grid>
          <Text name="shipping_fee" label="Shipping fee (₱) *" type="number" step="0.01" min="0" defaultValue={s.shipping_fee} required />
          <Text
            name="free_shipping_min"
            label="Free shipping when order is at least (₱) — empty = never"
            type="number"
            step="0.01"
            min="0"
            defaultValue={s.free_shipping_min}
          />
        </Grid>
      </Section>

      <Section title="Payments">
        <Check name="cod_enabled" label="Cash on Delivery" defaultChecked={s.cod_enabled} />
        <Wallet prefix="gcash" label="GCash" s={s} storeId={storeId} onBusy={setBusy} />
        <Wallet prefix="maya" label="Maya" s={s} storeId={storeId} onBusy={setBusy} />
      </Section>

      <div className="sticky bottom-0 -mx-5 md:mx-0 bg-white/95 backdrop-blur border-t border-neutral-200 px-5 py-4 flex items-center gap-4">
        <button type="submit" disabled={pending || busy > 0} className={btnPrimary}>
          {pending ? "Saving…" : busy > 0 ? "Uploading…" : "Save settings"}
        </button>
        {state?.error && <p className="text-sm text-rose-600">{state.error}</p>}
        {state?.ok && <p className="text-sm text-emerald-700">{state.message}</p>}
      </div>
    </form>
  );
}

function Floor({
  n,
  label,
  categoryId,
  categories,
}: {
  n: 1 | 2;
  label: string | null;
  categoryId: string | null;
  categories: { id: string; name: string }[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 rounded-md border border-neutral-200 p-4">
      <Text name={`floor${n}_label`} label={`Floor ${n} name`} defaultValue={label} placeholder={n === 1 ? "Men" : "Women"} />
      <div>
        <label className={labelCls} htmlFor={`floor${n}_category_id`}>
          Floor {n} category
        </label>
        <select id={`floor${n}_category_id`} name={`floor${n}_category_id`} defaultValue={categoryId ?? ""} className={inputCls}>
          <option value="">{n === 1 ? "— None (hide this floor) —" : "— None (single floor) —"}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function Wallet({
  prefix,
  label,
  s,
  storeId,
  onBusy,
}: {
  prefix: "gcash" | "maya";
  label: string;
  s: StoreSettings;
  storeId: string;
  onBusy: React.Dispatch<React.SetStateAction<number>>;
}) {
  const [on, setOn] = useState(Boolean(s[`${prefix}_enabled`]));
  return (
    <div className="rounded-md border border-neutral-200 p-4 space-y-4">
      <label className="flex items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          name={`${prefix}_enabled`}
          checked={on}
          onChange={(e) => setOn(e.target.checked)}
          className="h-4 w-4 accent-neutral-900"
        />
        {label} (customer uploads a screenshot)
      </label>
      <div className={on ? "space-y-4" : "hidden"}>
        <Grid>
          <Text name={`${prefix}_name`} label="Account name" defaultValue={s[`${prefix}_name`]} />
          <Text name={`${prefix}_number`} label="Number" defaultValue={s[`${prefix}_number`]} />
        </Grid>
        <ImageField name={`${prefix}_qr_url`} label="QR code" value={s[`${prefix}_qr_url`]} storeId={storeId} onBusy={onBusy} contain />
      </div>
    </div>
  );
}

function ImageField({
  name,
  label,
  value,
  storeId,
  onBusy,
  contain,
}: {
  name: string;
  label: string;
  value: string | null;
  storeId: string;
  onBusy: React.Dispatch<React.SetStateAction<number>>;
  contain?: boolean;
}) {
  const [url, setUrl] = useState(value ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function onFile(file?: File) {
    if (!file) return;
    setError(null);
    setLoading(true);
    onBusy((n) => n + 1);
    try {
      setUrl(await uploadPublicImage(file, "store-assets", storeId, 2200));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
      onBusy((n) => n - 1);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <span className={labelCls}>{label}</span>
      <input type="hidden" name={name} value={url} />
      <div className="flex items-center gap-3">
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md border border-neutral-200 bg-neutral-50">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className={`h-full w-full ${contain ? "object-contain" : "object-cover"}`} />
          ) : (
            <div className="h-full w-full grid place-items-center text-[10px] text-neutral-400">None</div>
          )}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={loading} className={btnSecondary}>
            {loading ? "Uploading…" : url ? "Replace" : "Upload"}
          </button>
          {url && (
            <button type="button" onClick={() => setUrl("")} className="text-sm text-neutral-500 hover:text-rose-600">
              Remove
            </button>
          )}
        </div>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <h2 className="text-sm font-medium mb-4">{title}</h2>
      <div className="space-y-4">{children}</div>
    </Card>
  );
}

function Grid({ children, cols = 2 }: { children: React.ReactNode; cols?: 2 | 3 }) {
  return <div className={`grid gap-4 ${cols === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>{children}</div>;
}

function Text({
  name,
  label,
  defaultValue,
  ...props
}: { name: string; label: string; defaultValue?: string | number | null } & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "defaultValue"
>) {
  return (
    <div>
      <label className={labelCls} htmlFor={name}>
        {label}
      </label>
      <input id={name} name={name} defaultValue={defaultValue ?? ""} className={inputCls} {...props} />
    </div>
  );
}

function Color({ name, label, defaultValue }: { name: string; label: string; defaultValue: string }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div>
      <label className={labelCls} htmlFor={name}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="h-9 w-10 cursor-pointer rounded border border-neutral-300"
          aria-label={label}
        />
        <input id={name} name={name} value={value} onChange={(e) => setValue(e.target.value)} className={inputCls} />
      </div>
    </div>
  );
}

function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return (
    <label className="flex items-center gap-3 rounded-md border border-neutral-200 p-4 text-sm font-medium">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-4 w-4 accent-neutral-900" />
      {label}
    </label>
  );
}

export function TeamForm({ admins }: { admins: { id: string; email: string | null; full_name: string | null }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setAdminRole, null);
  return (
    <Card className="p-5 max-w-3xl">
      <h2 className="text-sm font-medium">Team</h2>
      <p className="text-xs text-neutral-500 mt-1 mb-4">
        People who can open this dashboard. They must create an account on the store first.
      </p>
      <ul className="mb-4 divide-y divide-neutral-100 text-sm">
        {admins.map((a) => (
          <li key={a.id} className="py-2 flex justify-between">
            <span>{a.full_name || a.email}</span>
            <span className="text-neutral-500">{a.email}</span>
          </li>
        ))}
      </ul>
      <form action={action} className="flex flex-wrap gap-2">
        <input name="email" type="email" required placeholder="their@email.com" className={`${inputCls} flex-1 min-w-56`} />
        <select name="role" className={`${inputCls} w-auto`} defaultValue="admin">
          <option value="admin">Make admin</option>
          <option value="customer">Remove admin</option>
        </select>
        <button type="submit" disabled={pending} className={btnPrimary}>
          {pending ? "…" : "Apply"}
        </button>
      </form>
      {state?.error && <p className="mt-2 text-sm text-rose-600">{state.error}</p>}
      {state?.ok && <p className="mt-2 text-sm text-emerald-700">{state.message} Refresh to see the list.</p>}
    </Card>
  );
}
