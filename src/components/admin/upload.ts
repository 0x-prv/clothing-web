"use client";

import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";

/** Uploads an image straight from the browser to a public bucket (admins only — enforced by storage RLS). */
export async function uploadPublicImage(
  file: File,
  bucket: "product-images" | "store-assets",
  storeId: string,
  maxDim = 1800,
): Promise<string> {
  const small = await compressImage(file, maxDim, 0.85);
  const ext = small.type === "image/webp" ? "webp" : (small.name.split(".").pop() || "jpg").toLowerCase();
  const path = `${storeId}/${crypto.randomUUID()}.${ext}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from(bucket).upload(path, small, {
    contentType: small.type || "image/jpeg",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
