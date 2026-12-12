"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { STORE_ID, TAGS } from "@/lib/data";
import { ORDER_STATUSES, PAYMENT_STATUSES, slugify } from "@/lib/format";

export type FormState = { ok?: boolean; error?: string; message?: string } | null;

const str = (fd: FormData, key: string, max = 500) => String(fd.get(key) ?? "").trim().slice(0, max);
const optStr = (fd: FormData, key: string, max = 500) => str(fd, key, max) || null;
const num = (fd: FormData, key: string) => {
  const raw = str(fd, key, 20);
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
};
const bool = (fd: FormData, key: string) => fd.get(key) === "on" || fd.get(key) === "true";
const isHttpUrl = (u: string) => /^https:\/\/\S+$/i.test(u);

// ---------------------------------------------------------------- products

type VariantInput = { id?: string; size: string; color: string; stock: number; sku?: string; sort_order?: number };

export async function saveProduct(_prev: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();

  const id = str(fd, "id", 40) || null;
  const name = str(fd, "name", 160);
  const price = num(fd, "price");
  const compareAt = num(fd, "compare_at_price");
  if (!name) return { error: "Product name is required." };
  if (price === null || Number.isNaN(price)) return { error: "Enter a valid price." };
  if (Number.isNaN(compareAt)) return { error: "Compare-at price must be a number." };

  let images: string[];
  let variants: VariantInput[];
  try {
    images = (JSON.parse(str(fd, "images", 20000) || "[]") as string[]).filter(isHttpUrl).slice(0, 12);
    variants = (JSON.parse(str(fd, "variants", 20000) || "[]") as VariantInput[])
      .map((v, i) => ({
        id: v.id || undefined,
        size: String(v.size ?? "").trim().slice(0, 30) || "One Size",
        color: String(v.color ?? "").trim().slice(0, 40),
        stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
        sku: String(v.sku ?? "").trim().slice(0, 60) || undefined,
        sort_order: i,
      }))
      .slice(0, 100);
  } catch {
    return { error: "Couldn't read images or sizes. Please try again." };
  }
  if (!variants.length) return { error: "Add at least one size/variant." };

  const seen = new Set<string>();
  for (const v of variants) {
    const key = `${v.size.toLowerCase()}|${v.color.toLowerCase()}`;
    if (seen.has(key)) return { error: `Duplicate variant: ${v.size}${v.color ? ` / ${v.color}` : ""}` };
    seen.add(key);
  }

  // unique slug within the store
  const base = slugify(str(fd, "slug", 100) || name) || "product";
  let slug = base;
  for (let i = 2; i < 50; i++) {
    let q = supabase.from("products").select("id").eq("store_id", STORE_ID).eq("slug", slug);
    if (id) q = q.neq("id", id);
    const { data } = await q.maybeSingle();
    if (!data) break;
    slug = `${base}-${i}`;
  }

  const row = {
    store_id: STORE_ID,
    name,
    slug,
    category_id: str(fd, "category_id", 40) || null,
    description: str(fd, "description", 5000),
    price,
    compare_at_price: compareAt,
    images,
    is_active: bool(fd, "is_active"),
    is_featured: bool(fd, "is_featured"),
  };

  let productId = id;
  if (id) {
    const { error } = await supabase.from("products").update(row).eq("id", id).eq("store_id", STORE_ID);
    if (error) return { error: error.message };
  } else {
    const { data, error } = await supabase.from("products").insert(row).select("id").single();
    if (error || !data) return { error: error?.message ?? "Couldn't create product." };
    productId = data.id;
  }

  // sync variants
  const { data: existing } = await supabase.from("product_variants").select("id").eq("product_id", productId!);
  const keepIds = new Set(variants.filter((v) => v.id).map((v) => v.id));
  const toDelete = (existing ?? []).map((v) => v.id).filter((vid) => !keepIds.has(vid));
  if (toDelete.length) {
    const { error } = await supabase.from("product_variants").delete().in("id", toDelete);
    if (error) return { error: error.message };
  }
  for (const v of variants) {
    const payload = { product_id: productId!, size: v.size, color: v.color, stock: v.stock, sku: v.sku ?? null, sort_order: v.sort_order ?? 0 };
    const { error } = v.id
      ? await supabase.from("product_variants").update(payload).eq("id", v.id).eq("product_id", productId!)
      : await supabase.from("product_variants").insert(payload);
    if (error) return { error: error.message };
  }

  updateTag(TAGS.catalog);
  if (!id) redirect(`/admin/products/${productId}?created=1`);
  return { ok: true, message: "Saved." };
}

export async function deleteProduct(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(fd, "id", 40);
  if (id) {
    await supabase.from("products").delete().eq("id", id).eq("store_id", STORE_ID);
    updateTag(TAGS.catalog);
  }
  redirect("/admin/products");
}

export async function toggleProduct(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(fd, "id", 40);
  const field = str(fd, "field", 20);
  if (!id || !["is_active", "is_featured"].includes(field)) return;
  await supabase
    .from("products")
    .update({ [field]: fd.get("value") === "true" })
    .eq("id", id)
    .eq("store_id", STORE_ID);
  updateTag(TAGS.catalog);
}

// -------------------------------------------------------------- categories

export async function saveCategory(_prev: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const id = str(fd, "id", 40);
  const name = str(fd, "name", 60);
  if (!name) return { error: "Category name is required." };
  const row = {
    store_id: STORE_ID,
    name,
    slug: slugify(str(fd, "slug", 60) || name),
    sort_order: Math.floor(Number(str(fd, "sort_order", 6)) || 0),
  };
  const { error } = id
    ? await supabase.from("categories").update(row).eq("id", id).eq("store_id", STORE_ID)
    : await supabase.from("categories").insert(row);
  if (error) {
    return { error: error.code === "23505" ? "A category with that slug already exists." : error.message };
  }
  updateTag(TAGS.catalog);
  return { ok: true };
}

export async function deleteCategory(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(fd, "id", 40);
  if (id) {
    await supabase.from("categories").delete().eq("id", id).eq("store_id", STORE_ID);
    updateTag(TAGS.catalog);
  }
}

// ------------------------------------------------------------------ orders

export async function updateOrder(_prev: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const id = str(fd, "id", 40);
  const status = str(fd, "status", 20);
  const paymentStatus = str(fd, "payment_status", 20);
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) return { error: "Invalid status." };
  if (!(PAYMENT_STATUSES as readonly string[]).includes(paymentStatus)) return { error: "Invalid payment status." };

  const { error } = await supabase
    .from("orders")
    .update({ status, payment_status: paymentStatus })
    .eq("id", id)
    .eq("store_id", STORE_ID);
  if (error) return { error: error.message };
  updateTag(TAGS.catalog); // cancelling restocks
  return { ok: true, message: "Order updated." };
}

// ---------------------------------------------------------------- settings

export async function saveSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const hex = (key: string, fallback: string) => {
    const v = str(fd, key, 9);
    return /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback;
  };
  const url = (key: string) => {
    const v = str(fd, key, 500);
    return v && isHttpUrl(v) ? v : null;
  };
  const shippingFee = num(fd, "shipping_fee");
  const freeMin = num(fd, "free_shipping_min");
  if (shippingFee === null || Number.isNaN(shippingFee)) return { error: "Enter a valid shipping fee." };
  if (Number.isNaN(freeMin)) return { error: "Free shipping minimum must be a number." };

  const row = {
    store_name: str(fd, "store_name", 80) || "My Store",
    tagline: optStr(fd, "tagline", 160),
    announcement: optStr(fd, "announcement", 160),
    hero_title: optStr(fd, "hero_title", 120),
    hero_subtitle: optStr(fd, "hero_subtitle", 300),
    logo_url: url("logo_url"),
    hero_image_url: url("hero_image_url"),
    primary_color: hex("primary_color", "#1a1a1a"),
    background_color: hex("background_color", "#faf9f6"),
    contact_email: optStr(fd, "contact_email", 160),
    contact_phone: optStr(fd, "contact_phone", 40),
    address: optStr(fd, "address", 300),
    facebook_url: url("facebook_url"),
    instagram_url: url("instagram_url"),
    tiktok_url: url("tiktok_url"),
    shipping_fee: shippingFee,
    free_shipping_min: freeMin,
    cod_enabled: bool(fd, "cod_enabled"),
    gcash_enabled: bool(fd, "gcash_enabled"),
    gcash_name: optStr(fd, "gcash_name", 80),
    gcash_number: optStr(fd, "gcash_number", 30),
    gcash_qr_url: url("gcash_qr_url"),
    maya_enabled: bool(fd, "maya_enabled"),
    maya_name: optStr(fd, "maya_name", 80),
    maya_number: optStr(fd, "maya_number", 30),
    maya_qr_url: url("maya_qr_url"),
    shop3d_enabled: bool(fd, "shop3d_enabled"),
    floor1_label: optStr(fd, "floor1_label", 30),
    floor1_category_id: str(fd, "floor1_category_id", 40) || null,
    floor2_label: optStr(fd, "floor2_label", 30),
    floor2_category_id: str(fd, "floor2_category_id", 40) || null,
  };
  if (!row.cod_enabled && !row.gcash_enabled && !row.maya_enabled) {
    return { error: "Turn on at least one payment method." };
  }

  const { error } = await supabase.from("store_settings").update(row).eq("store_id", STORE_ID);
  if (error) return { error: error.message };
  updateTag(TAGS.settings);
  return { ok: true, message: "Settings saved." };
}

// ------------------------------------------------------------------- team

export async function setAdminRole(_prev: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireAdmin();
  const email = str(fd, "email", 160).toLowerCase();
  const makeAdmin = fd.get("role") === "admin";
  if (!email) return { error: "Enter an email." };

  // Role changes bypass RLS on purpose (customers can never edit their own role).
  const admin = createAdminClient();
  const { data: target } = await admin
    .from("profiles")
    .select("id, role")
    .eq("store_id", STORE_ID)
    .ilike("email", email)
    .maybeSingle();
  if (!target) return { error: "No account with that email. Ask them to sign up first." };
  if (target.id === user.id && !makeAdmin) return { error: "You can't remove your own admin access." };

  const { error } = await admin
    .from("profiles")
    .update({ role: makeAdmin ? "admin" : "customer" })
    .eq("id", target.id);
  if (error) return { error: error.message };
  return { ok: true, message: makeAdmin ? `${email} is now an admin.` : `${email} is no longer an admin.` };
}
