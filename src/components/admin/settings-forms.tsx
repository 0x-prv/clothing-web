"use client";

import { useActionState, useState } from "react";
import {
  Banknote,
  Box,
  GalleryHorizontalEnd,
  LayoutGrid,
  Megaphone,
  Phone,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Truck,
  UserPlus,
} from "lucide-react";
import { saveHomepage, savePayments, saveStoreInfo, setAdminRole, type FormState } from "@/app/admin/actions";
import type { StoreSettings } from "@/lib/types";
import { ImageField, SaveBar, SelectField, TextArea, TextField, Toggle, btnPrimary } from "./fields";
import { Card, Section, inputCls } from "./ui";

type Cat = { id: string; name: string; slug: string };

// ----------------------------------------------------------- store info
export function StoreInfoForm({ storeId, s }: { storeId: string; s: StoreSettings }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveStoreInfo, null);
  const [busy, setBusy] = useState(0);
  return (
    <form action={action} className="mx-auto max-w-3xl space-y-6">
      <Section icon={Store} title="Your brand" description="How your store is named and shown at the top of every page.">
        <TextField name="store_name" label="Store name" defaultValue={s.store_name} required help="Shown in the header, browser tab and emails." />
        <TextField name="tagline" label="Short description" defaultValue={s.tagline} placeholder="e.g. Everyday pieces, made to last" help="One line about your brand. Shown in the footer and on Google." />
        <ImageField
          name="logo_url"
          label="Logo (optional)"
          value={s.logo_url}
          storeId={storeId}
          onBusy={setBusy}
          contain
          ratio="aspect-[3/1]"
          help="If you add a logo, it replaces the store name in the header. A wide PNG with a transparent background looks best."
        />
      </Section>

      <Section icon={Megaphone} title="Announcement bar" description="The thin black bar at the very top of the website.">
        <TextField
          name="announcement"
          label="Message"
          defaultValue={s.announcement}
          placeholder="e.g. Free shipping on orders over ₱2,500"
          help="Leave it empty to hide the bar."
        />
      </Section>

      <Section icon={Phone} title="Contact & social media" description="Shown in the footer and on the order confirmation page.">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="contact_email" label="Email" type="email" defaultValue={s.contact_email} placeholder="hello@yourstore.com" />
          <TextField name="contact_phone" label="Phone / Viber" defaultValue={s.contact_phone} placeholder="0917 123 4567" />
        </div>
        <TextField name="address" label="Store address (optional)" defaultValue={s.address} placeholder="e.g. Unit 2, SM Megamall, Mandaluyong" />
        <div className="grid gap-5 sm:grid-cols-3">
          <TextField name="facebook_url" label="Facebook link" type="url" defaultValue={s.facebook_url} placeholder="https://facebook.com/…" />
          <TextField name="instagram_url" label="Instagram link" type="url" defaultValue={s.instagram_url} placeholder="https://instagram.com/…" />
          <TextField name="tiktok_url" label="TikTok link" type="url" defaultValue={s.tiktok_url} placeholder="https://tiktok.com/@…" />
        </div>
      </Section>

      <SaveBar state={state} pending={pending} busy={busy} />
    </form>
  );
}

// ------------------------------------------------------------- homepage
export function HomepageForm({ storeId, s, categories }: { storeId: string; s: StoreSettings; categories: Cat[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveHomepage, null);
  const [busy, setBusy] = useState(0);
  const [floorsOn, setFloorsOn] = useState(s.home_floors_enabled);
  const [lookOn, setLookOn] = useState(s.home_lookbook_enabled);
  const catOptions = [{ value: "", label: "— Choose a category —" }, ...categories.map((c) => ({ value: c.id, label: c.name }))];
  const linkOptions = [
    { value: "/shop", label: "All products" },
    ...categories.map((c) => ({ value: `/shop?category=${c.slug}`, label: `Category: ${c.name}` })),
  ];

  return (
    <form action={action} className="mx-auto max-w-3xl space-y-6">
      <Section
        icon={Box}
        title="3D shop"
        description="The shop customers see first. Each floor shows the clothes from one category."
      >
        <TextField
          name="sign_text"
          label="Moving text on the shop sign"
          defaultValue={s.sign_text}
          placeholder="New arrivals every week  •  20% off all dresses  •  Free shipping over ₱2,500"
          help="This scrolls across the black sign above the shop. Separate messages with “ • ”."
        />
        {categories.length === 0 && (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            You don&apos;t have categories yet. Create “Men” and “Women” in <strong>Categories</strong> first, then come back here.
          </p>
        )}
        <div className="grid gap-5 rounded-xl bg-neutral-50 p-4 sm:grid-cols-2">
          <TextField name="floor1_label" label="1st floor name" defaultValue={s.floor1_label} placeholder="Men" />
          <SelectField name="floor1_category_id" label="Clothes on the 1st floor" defaultValue={s.floor1_category_id} options={catOptions} />
        </div>
        <div className="grid gap-5 rounded-xl bg-neutral-50 p-4 sm:grid-cols-2">
          <TextField name="floor2_label" label="2nd floor name" defaultValue={s.floor2_label} placeholder="Women" />
          <SelectField name="floor2_category_id" label="Clothes on the 2nd floor" defaultValue={s.floor2_category_id} options={catOptions} />
        </div>
        <p className="text-xs text-neutral-500">
          Until a floor has products, it shows sample clothes. Photos with a transparent background (PNG) look best on the racks.
        </p>
      </Section>

      <Section icon={ShieldCheck} title="Trust strip" description="A thin row under the 3D shop: shipping, Cash on Delivery, GCash/Maya.">
        <Toggle name="home_benefits_enabled" label="Show the trust strip" defaultChecked={s.home_benefits_enabled} help="Shipping and payment info is filled in for you from Payments & shipping." />
        <TextField name="home_benefit_extra" label="Extra promise (optional)" defaultValue={s.home_benefit_extra} placeholder="e.g. Easy exchanges within 7 days" />
      </Section>

      <Section icon={Sparkles} title="New arrivals" description="Your 8 newest products, so customers can shop right away.">
        <Toggle name="home_new_enabled" label="Show new arrivals" defaultChecked={s.home_new_enabled} help="Updates by itself every time you add a product." />
      </Section>

      <Section icon={LayoutGrid} title="Shop by floor" description="Two big pictures that take customers to each floor's clothes.">
        <Toggle name="home_floors_enabled" label="Show shop by floor" defaultChecked={s.home_floors_enabled} onChange={setFloorsOn} />
        <div className={floorsOn ? "grid gap-6 sm:grid-cols-2" : "hidden"}>
          <ImageField name="floor1_image_url" label={`Picture for ${s.floor1_label || "1st floor"}`} value={s.floor1_image_url} storeId={storeId} onBusy={setBusy} ratio="aspect-[4/3]" help="Optional. If empty, the first product photo is used." />
          <ImageField name="floor2_image_url" label={`Picture for ${s.floor2_label || "2nd floor"}`} value={s.floor2_image_url} storeId={storeId} onBusy={setBusy} ratio="aspect-[4/3]" help="Optional. If empty, the first product photo is used." />
        </div>
      </Section>

      <Section icon={GalleryHorizontalEnd} title="Lookbook banner" description="A big picture with a short story — great for a new collection or a sale.">
        <Toggle name="home_lookbook_enabled" label="Show the lookbook banner" defaultChecked={s.home_lookbook_enabled} onChange={setLookOn} />
        <div className={lookOn ? "space-y-5" : "hidden"}>
          <ImageField name="lookbook_image_url" label="Picture" value={s.lookbook_image_url} storeId={storeId} onBusy={setBusy} help="A wide or square photo of your collection." />
          <TextField name="lookbook_title" label="Title" defaultValue={s.lookbook_title} placeholder="The Linen Edit" />
          <TextArea name="lookbook_text" label="Short text" defaultValue={s.lookbook_text} rows={2} placeholder="Light, breathable pieces made for warm days." />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField name="lookbook_button" label="Button text" defaultValue={s.lookbook_button} placeholder="Shop the edit" />
            <SelectField name="lookbook_link" label="Button opens" defaultValue={s.lookbook_link ?? "/shop"} options={linkOptions} />
          </div>
        </div>
      </Section>

      <SaveBar state={state} pending={pending} busy={busy} />
    </form>
  );
}

// ------------------------------------------------------------- payments
export function PaymentsForm({ storeId, s }: { storeId: string; s: StoreSettings }) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePayments, null);
  const [busy, setBusy] = useState(0);
  return (
    <form action={action} className="mx-auto max-w-3xl space-y-6">
      <Section icon={Truck} title="Shipping" description="What customers pay for delivery.">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="shipping_fee" label="Shipping fee (₱)" type="number" min="0" step="0.01" defaultValue={s.shipping_fee} required help="Added to every order." />
          <TextField
            name="free_shipping_min"
            label="Free shipping when the order reaches (₱)"
            type="number"
            min="0"
            step="0.01"
            defaultValue={s.free_shipping_min}
            placeholder="e.g. 2500"
            help="Leave empty if you never offer free shipping."
          />
        </div>
      </Section>

      <Section icon={Banknote} title="Cash on Delivery" description="Customers pay the rider when the order arrives.">
        <Toggle name="cod_enabled" label="Accept Cash on Delivery" defaultChecked={s.cod_enabled} />
      </Section>

      <Wallet prefix="gcash" title="GCash" s={s} storeId={storeId} onBusy={setBusy} />
      <Wallet prefix="maya" title="Maya" s={s} storeId={storeId} onBusy={setBusy} />

      <SaveBar state={state} pending={pending} busy={busy} />
    </form>
  );
}

function Wallet({
  prefix,
  title,
  s,
  storeId,
  onBusy,
}: {
  prefix: "gcash" | "maya";
  title: string;
  s: StoreSettings;
  storeId: string;
  onBusy: React.Dispatch<React.SetStateAction<number>>;
}) {
  const [on, setOn] = useState(Boolean(s[`${prefix}_enabled`]));
  return (
    <Section icon={Smartphone} title={title} description={`Customers send money to your ${title}, then upload a screenshot. You check it and mark the order as paid.`}>
      <Toggle name={`${prefix}_enabled`} label={`Accept ${title}`} defaultChecked={on} onChange={setOn} />
      <div className={on ? "space-y-5" : "hidden"}>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name={`${prefix}_name`} label="Account name" defaultValue={s[`${prefix}_name`]} placeholder="Juan Dela Cruz" />
          <TextField name={`${prefix}_number`} label={`${title} number`} defaultValue={s[`${prefix}_number`]} placeholder="0917 123 4567" />
        </div>
        <ImageField
          name={`${prefix}_qr_url`}
          label="QR code"
          value={s[`${prefix}_qr_url`]}
          storeId={storeId}
          onBusy={onBusy}
          contain
          ratio="aspect-square"
          maxWidth="max-w-[220px]"
          help={`Take a screenshot of your ${title} QR code and upload it here.`}
        />
      </div>
    </Section>
  );
}

// ----------------------------------------------------------------- team
export function TeamForm({ admins }: { admins: { id: string; email: string | null; full_name: string | null }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setAdminRole, null);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card>
        <ul className="divide-y divide-neutral-100">
          {admins.map((a) => (
            <li key={a.id} className="flex items-center gap-4 px-6 py-4">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-neutral-900 text-sm font-medium text-white">
                {(a.full_name || a.email || "?").slice(0, 1).toUpperCase()}
              </span>
              <span className="flex-1">
                <span className="block text-sm font-medium">{a.full_name || "—"}</span>
                <span className="block text-sm text-neutral-500">{a.email}</span>
              </span>
              <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-700">Admin</span>
            </li>
          ))}
        </ul>
      </Card>

      <Section icon={UserPlus} title="Add or remove someone" description="Give a staff member access to this dashboard. They must create an account on your store first (Log in → Create account).">
        <form action={action} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <input name="email" type="email" required placeholder="their@email.com" className={inputCls} aria-label="Email" />
            <select name="role" className={inputCls} defaultValue="admin" aria-label="Action">
              <option value="admin">Give access</option>
              <option value="customer">Remove access</option>
            </select>
            <button type="submit" disabled={pending} className={btnPrimary}>
              {pending ? "…" : "Apply"}
            </button>
          </div>
          {state?.error && <p className="text-sm text-rose-600">{state.error}</p>}
          {state?.ok && <p className="text-sm text-emerald-700">{state.message} Refresh the page to see the list.</p>}
        </form>
      </Section>
    </div>
  );
}
