"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { STORE_ID, TAGS } from "@/lib/data";
import { ORDER_STATUSES, PAYMENT_STATUSES, slugify } from "@/lib/format";
import { SAMPLE_PREFIX, SAMPLE_TEES, sampleVariants } from "@/lib/demo-catalog";

export type FormState = { ok?: boolean; error?: string; message?: string; savedAt?: number } | null;

const str = (fd: FormData, key: string, max = 500) => String(fd.get(key) ?? "").trim().slice(0, max);
const optStr = (fd: FormData, key: string, max = 500) => str(fd, key, max) || null;
const num = (fd: FormData, key: string) => {
  const raw = str(fd, key, 20);
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
};
const bool = (fd: FormData, key: string) => fd.get(key) === "on" || fd.get(key) === "true";
// https URLs (uploads) or the built-in sample photos in /public/demo
const isHttpUrl = (u: string) => /^https:\/\/\S+$/i.test(u) || /^\/demo\/[\w.-]+$/.test(u);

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

// ------------------------------------------------------------- quick order actions

/** One-click status change from the order page ("Mark as shipped", "Mark as paid", …). */
export async function setOrderField(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = str(fd, "id", 40);
  const field = str(fd, "field", 20);
  const value = str(fd, "value", 20);
  const allowed =
    (field === "status" && (ORDER_STATUSES as readonly string[]).includes(value)) ||
    (field === "payment_status" && (PAYMENT_STATUSES as readonly string[]).includes(value));
  if (!id || !allowed) return;
  await supabase.from("orders").update({ [field]: value }).eq("id", id).eq("store_id", STORE_ID);
  updateTag(TAGS.catalog); // cancelling restocks
}

// ---------------------------------------------------------------- settings
// Each settings page saves only its own fields, so pages never overwrite each other.

const url = (fd: FormData, key: string) => {
  const v = str(fd, key, 500);
  return v && isHttpUrl(v) ? v : null;
};

async function updateSettings(row: Record<string, unknown>): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("store_settings").update(row).eq("store_id", STORE_ID);
  if (error) {
    return {
      error: error.message.includes("column")
        ? "Your database needs an update. Run the newest file in supabase/migrations in the Supabase SQL Editor."
        : error.message,
    };
  }
  updateTag(TAGS.settings);
  return { ok: true, message: "Saved. Your store is updated.", savedAt: Date.now() };
}

export async function saveStoreInfo(_prev: FormState, fd: FormData): Promise<FormState> {
  return updateSettings({
    store_name: str(fd, "store_name", 80) || "My Store",
    tagline: optStr(fd, "tagline", 160),
    logo_url: url(fd, "logo_url"),
    announcement: optStr(fd, "announcement", 160),
    contact_email: optStr(fd, "contact_email", 160),
    contact_phone: optStr(fd, "contact_phone", 40),
    address: optStr(fd, "address", 300),
    facebook_url: url(fd, "facebook_url"),
    instagram_url: url(fd, "instagram_url"),
    tiktok_url: url(fd, "tiktok_url"),
  });
}

export async function saveHomepage(_prev: FormState, fd: FormData): Promise<FormState> {
  const link = str(fd, "lookbook_link", 200);
  return updateSettings({
    sign_text: optStr(fd, "sign_text", 300),
    floor1_label: optStr(fd, "floor1_label", 30),
    floor1_category_id: str(fd, "floor1_category_id", 40) || null,
    floor2_label: optStr(fd, "floor2_label", 30),
    floor2_category_id: str(fd, "floor2_category_id", 40) || null,
    home_benefits_enabled: bool(fd, "home_benefits_enabled"),
    home_benefit_extra: optStr(fd, "home_benefit_extra", 80),
    home_new_enabled: bool(fd, "home_new_enabled"),
    home_floors_enabled: bool(fd, "home_floors_enabled"),
    floor1_image_url: url(fd, "floor1_image_url"),
    floor2_image_url: url(fd, "floor2_image_url"),
    home_lookbook_enabled: bool(fd, "home_lookbook_enabled"),
    lookbook_image_url: url(fd, "lookbook_image_url"),
    lookbook_title: optStr(fd, "lookbook_title", 80),
    lookbook_text: optStr(fd, "lookbook_text", 300),
    lookbook_button: optStr(fd, "lookbook_button", 40),
    lookbook_link: link.startsWith("/") ? link : "/shop",
  });
}

export async function savePayments(_prev: FormState, fd: FormData): Promise<FormState> {
  const shippingFee = num(fd, "shipping_fee");
  const freeMin = num(fd, "free_shipping_min");
  if (shippingFee === null || Number.isNaN(shippingFee)) return { error: "Enter a valid shipping fee (numbers only)." };
  if (Number.isNaN(freeMin)) return { error: "Free shipping amount must be a number." };
  const row = {
    shipping_fee: shippingFee,
    free_shipping_min: freeMin,
    cod_enabled: bool(fd, "cod_enabled"),
    gcash_enabled: bool(fd, "gcash_enabled"),
    gcash_name: optStr(fd, "gcash_name", 80),
    gcash_number: optStr(fd, "gcash_number", 30),
    gcash_qr_url: url(fd, "gcash_qr_url"),
    maya_enabled: bool(fd, "maya_enabled"),
    maya_name: optStr(fd, "maya_name", 80),
    maya_number: optStr(fd, "maya_number", 30),
    maya_qr_url: url(fd, "maya_qr_url"),
  };
  if (!row.cod_enabled && !row.gcash_enabled && !row.maya_enabled) {
    return { error: "Turn on at least one way to pay, or customers can't check out." };
  }
  if (row.gcash_enabled && !row.gcash_number && !row.gcash_qr_url) {
    return { error: "Add your GCash number or QR code so customers know where to send payment." };
  }
  if (row.maya_enabled && !row.maya_number && !row.maya_qr_url) {
    return { error: "Add your Maya number or QR code so customers know where to send payment." };
  }
  return updateSettings(row);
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

// ---------------------------------------------------------- sample products

/** Fill the store with sample T-shirts (Men + Women) so a client can see the finished result. */
export async function addSampleProducts(): Promise<FormState> {
  const { supabase } = await requireAdmin();

  // make sure the two floors' categories exist
  const ensureCategory = async (name: string, slug: string, sort: number) => {
    const { data } = await supabase.from("categories").select("id").eq("store_id", STORE_ID).eq("slug", slug).maybeSingle();
    if (data) return data.id as string;
    const { data: created, error } = await supabase
      .from("categories")
      .insert({ store_id: STORE_ID, name, slug, sort_order: sort })
      .select("id")
      .single();
    if (error || !created) throw new Error(error?.message ?? "Couldn't create category");
    return created.id as string;
  };

  try {
    const menId = await ensureCategory("Men", "men", 1);
    const womenId = await ensureCategory("Women", "women", 2);

    const { data: existing } = await supabase
      .from("products")
      .select("slug")
      .eq("store_id", STORE_ID)
      .like("slug", `${SAMPLE_PREFIX}%`);
    const have = new Set((existing ?? []).map((p) => p.slug));

    let added = 0;
    // insert oldest first so the list reads in catalogue order under "newest first"
    for (const [i, t] of [...SAMPLE_TEES].reverse().entries()) {
      const slug = SAMPLE_PREFIX + t.file;
      if (have.has(slug)) continue;
      const { data: product, error } = await supabase
        .from("products")
        .insert({
          store_id: STORE_ID,
          category_id: t.floor === "men" ? menId : womenId,
          name: t.name,
          slug,
          description: t.description,
          price: t.price,
          compare_at_price: t.compareAt ?? null,
          images: [`/demo/${t.file}.webp`],
          is_active: true,
        })
        .select("id")
        .single();
      if (error || !product) throw new Error(error?.message ?? "Couldn't add a sample product");
      const { error: vErr } = await supabase
        .from("product_variants")
        .insert(sampleVariants(t.floor, i).map((v) => ({ ...v, product_id: product.id })));
      if (vErr) throw new Error(vErr.message);
      added++;
    }

    // point the 3D shop floors at Men / Women if they aren't set yet
    const { data: s } = await supabase
      .from("store_settings")
      .select("floor1_category_id, floor2_category_id")
      .eq("store_id", STORE_ID)
      .single();
    if (s && (!s.floor1_category_id || !s.floor2_category_id)) {
      await supabase
        .from("store_settings")
        .update({
          floor1_category_id: s.floor1_category_id ?? menId,
          floor2_category_id: s.floor2_category_id ?? womenId,
          ...(s.floor1_category_id ? {} : { floor1_label: "Men" }),
          ...(s.floor2_category_id ? {} : { floor2_label: "Women" }),
        })
        .eq("store_id", STORE_ID);
    }

    updateTag(TAGS.catalog);
    updateTag(TAGS.settings);
    return {
      ok: true,
      message: added ? `Added ${added} sample T-shirts. Open your store to see them.` : "Sample T-shirts are already in your store.",
      savedAt: Date.now(),
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Remove every sample product (orders that used them keep their history). */
export async function removeSampleProducts(): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const { error, count } = await supabase
    .from("products")
    .delete({ count: "exact" })
    .eq("store_id", STORE_ID)
    .like("slug", `${SAMPLE_PREFIX}%`);
  if (error) return { error: error.message };
  updateTag(TAGS.catalog);
  return { ok: true, message: `Removed ${count ?? 0} sample products.`, savedAt: Date.now() };
}
