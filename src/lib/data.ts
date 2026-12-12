import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/server";
import type { Category, Product, StoreSettings } from "@/lib/types";

export const STORE_ID = process.env.STORE_ID || "00000000-0000-0000-0000-000000000001";

/** Cache tags — admin actions call updateTag() with these after edits. */
export const TAGS = {
  settings: "settings",
  catalog: "catalog",
} as const;

export const DEFAULT_SETTINGS: StoreSettings = {
  store_id: STORE_ID,
  store_name: "Mersa",
  tagline: "A considered clothing experience",
  logo_url: null,
  primary_color: "#1a1a1a",
  background_color: "#faf9f6",
  hero_title: "Pieces made to be lived in",
  hero_subtitle: "Thoughtfully made essentials for everyday wear.",
  hero_image_url: null,
  announcement: null,
  contact_email: null,
  contact_phone: null,
  address: null,
  facebook_url: null,
  instagram_url: null,
  tiktok_url: null,
  currency: "PHP",
  shipping_fee: 150,
  free_shipping_min: null,
  cod_enabled: true,
  gcash_enabled: false,
  gcash_name: null,
  gcash_number: null,
  gcash_qr_url: null,
  maya_enabled: false,
  maya_name: null,
  maya_number: null,
  maya_qr_url: null,
  shop3d_enabled: true,
  floor1_label: "Men",
  floor1_category_id: null,
  floor2_label: "Women",
  floor2_category_id: null,
  sign_text: null,
  home_benefits_enabled: true,
  home_benefit_extra: "Easy exchanges within 7 days",
  home_new_enabled: true,
  home_floors_enabled: true,
  floor1_image_url: null,
  floor2_image_url: null,
  home_lookbook_enabled: false,
  lookbook_image_url: null,
  lookbook_title: "The Linen Edit",
  lookbook_text: "Light, breathable pieces made for warm days.",
  lookbook_button: "Shop the edit",
  lookbook_link: "/shop",
};

const PRODUCT_SELECT =
  "id, category_id, name, slug, description, price, compare_at_price, images, is_active, is_featured, created_at, category:categories(id, name, slug), variants:product_variants(id, product_id, size, color, stock, sku, sort_order)";

function normalizeProduct(row: Record<string, unknown>): Product {
  const p = row as unknown as Product;
  return {
    ...p,
    price: Number(p.price),
    compare_at_price: p.compare_at_price == null ? null : Number(p.compare_at_price),
    images: p.images ?? [],
    variants: [...(p.variants ?? [])].sort((a, b) => a.sort_order - b.sort_order),
  };
}

export async function getSettings(): Promise<StoreSettings> {
  "use cache";
  cacheTag(TAGS.settings);
  try {
    const { data, error } = await createPublicClient()
      .from("store_settings")
      .select("*")
      .eq("store_id", STORE_ID)
      .single();
    if (error || !data) throw error ?? new Error("No settings row");
    return {
      ...DEFAULT_SETTINGS,
      ...data,
      shipping_fee: Number(data.shipping_fee),
      free_shipping_min: data.free_shipping_min == null ? null : Number(data.free_shipping_min),
    };
  } catch (err) {
    console.error("[getSettings]", err);
    cacheLife("minutes"); // retry soon instead of keeping the fallback
    return DEFAULT_SETTINGS;
  }
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheTag(TAGS.catalog);
  try {
    const { data, error } = await createPublicClient()
      .from("categories")
      .select("id, name, slug, sort_order")
      .eq("store_id", STORE_ID)
      .order("sort_order")
      .order("name");
    if (error) throw error;
    return data ?? [];
  } catch (err) {
    console.error("[getCategories]", err);
    cacheLife("minutes");
    return [];
  }
}

export type ProductQuery = {
  category?: string;
  sort?: "new" | "price-asc" | "price-desc";
  q?: string;
  featured?: boolean;
  limit?: number;
};

export async function getProducts(query: ProductQuery = {}): Promise<Product[]> {
  "use cache";
  cacheTag(TAGS.catalog);
  try {
    const supabase = createPublicClient();
    let req = supabase
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("store_id", STORE_ID)
      .eq("is_active", true);

    if (query.category) {
      const { data: cat } = await supabase
        .from("categories")
        .select("id")
        .eq("store_id", STORE_ID)
        .eq("slug", query.category)
        .maybeSingle();
      if (!cat) return [];
      req = req.eq("category_id", cat.id);
    }
    if (query.featured) req = req.eq("is_featured", true);
    if (query.q) {
      const safe = query.q.replace(/[%_,()]/g, " ").trim();
      if (safe) req = req.ilike("name", `%${safe}%`);
    }

    if (query.sort === "price-asc") req = req.order("price", { ascending: true });
    else if (query.sort === "price-desc") req = req.order("price", { ascending: false });
    else req = req.order("created_at", { ascending: false });

    if (query.limit) req = req.limit(query.limit);

    const { data, error } = await req;
    if (error) throw error;
    return (data ?? []).map(normalizeProduct);
  } catch (err) {
    console.error("[getProducts]", err);
    cacheLife("minutes");
    return [];
  }
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  "use cache";
  cacheTag(TAGS.catalog);
  try {
    const { data, error } = await createPublicClient()
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("store_id", STORE_ID)
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();
    if (error) throw error;
    return data ? normalizeProduct(data) : null;
  } catch (err) {
    console.error("[getProductBySlug]", err);
    cacheLife("minutes");
    return null;
  }
}

// ------------------------------------------------------------- 3D shop hero

export type GarmentKind = "tee" | "shirt" | "pants" | "dress";
export type ShopItem = {
  id: string;
  slug: string;
  name: string;
  price: number;
  image: string | null;
  /** Shape drawn when there's no photo */
  kind?: GarmentKind;
  /** Sample piece shown while the store has no products yet */
  demo?: boolean;
};

const DEMO_MEN: [string, GarmentKind][] = [
  ["Linen Shirt", "shirt"], ["Boxy Tee", "tee"], ["Pleated Trousers", "pants"], ["Oxford Shirt", "shirt"],
  ["Heavy Tee", "tee"], ["Straight Denim", "pants"], ["Overshirt", "shirt"], ["Pocket Tee", "tee"],
  ["Cargo Pants", "pants"], ["Camp Collar Shirt", "shirt"], ["Polo Knit", "tee"], ["Chinos", "pants"],
  ["Flannel Shirt", "shirt"], ["Graphic Tee", "tee"], ["Work Pants", "pants"], ["Denim Shirt", "shirt"],
  ["Ringer Tee", "tee"], ["Linen Trousers", "pants"], ["Resort Shirt", "shirt"], ["Waffle Tee", "tee"],
];
const DEMO_WOMEN: [string, GarmentKind][] = [
  ["Slip Dress", "dress"], ["Poplin Top", "tee"], ["Wide Leg Pants", "pants"], ["Wrap Dress", "dress"],
  ["Linen Shirt", "shirt"], ["Midi Dress", "dress"], ["Ribbed Top", "tee"], ["Tailored Trousers", "pants"],
  ["Satin Dress", "dress"], ["Cropped Tee", "tee"], ["Shirt Dress", "dress"], ["Oversized Shirt", "shirt"],
  ["Maxi Dress", "dress"], ["Baby Tee", "tee"], ["Palazzo Pants", "pants"], ["Smock Dress", "dress"],
  ["Silk Blouse", "shirt"], ["Sun Dress", "dress"], ["Knit Top", "tee"], ["Culottes", "pants"],
];

function demoFloor(label: string, list: [string, GarmentKind][], prefix: string): ShopFloor {
  return {
    label,
    categorySlug: null,
    items: list.map(([name, kind], i) => ({
      id: `demo-${prefix}-${i}`,
      slug: "",
      name,
      price: 0,
      image: null,
      kind,
      demo: true,
    })),
  };
}
export type ShopFloor = { label: string; categorySlug: string | null; items: ShopItem[] };

const MAX_ITEMS_PER_FLOOR = 24;

function toShopItem(p: Product): ShopItem {
  return { id: p.id, slug: p.slug, name: p.name, price: p.price, image: p.images[0] ?? null };
}

/** Floors for the 3D shop hero, bottom floor first. Empty array = don't show the 3D shop. */
export async function getShopFloors(): Promise<ShopFloor[]> {
  "use cache";
  cacheTag(TAGS.settings, TAGS.catalog);
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  if (!settings.shop3d_enabled) return [];
  // No products yet → show the shop with sample clothes so it never looks empty
  const demo = () => [
    demoFloor(settings.floor1_label || "Men", DEMO_MEN, "m"),
    demoFloor(settings.floor2_label || "Women", DEMO_WOMEN, "w"),
  ];

  const configured = [
    { label: settings.floor1_label, id: settings.floor1_category_id },
    { label: settings.floor2_label, id: settings.floor2_category_id },
  ].filter((f) => f.id);

  if (!configured.length) {
    // Not set up yet → one floor with the newest pieces
    const items = (await getProducts({ limit: MAX_ITEMS_PER_FLOOR })).map(toShopItem);
    return items.length ? [{ label: "New in", categorySlug: null, items }] : demo();
  }

  const floors = await Promise.all(
    configured.map(async (f): Promise<ShopFloor | null> => {
      const cat = categories.find((c) => c.id === f.id);
      if (!cat) return null;
      const items = (await getProducts({ category: cat.slug, limit: MAX_ITEMS_PER_FLOOR })).map(toShopItem);
      return { label: f.label || cat.name, categorySlug: cat.slug, items };
    }),
  );
  const real = floors.filter((f): f is ShopFloor => !!f && f.items.length > 0);
  return real.length ? real : demo();
}
