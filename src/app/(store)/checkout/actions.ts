"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { STORE_ID, TAGS } from "@/lib/data";

export type CheckoutState = { error?: string; fields?: Record<string, string> } | null;

const MAX_PROOF_BYTES = 3.8 * 1024 * 1024;
const PROOF_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

const ERRORS: Record<string, string> = {
  CART_EMPTY: "Your bag is empty.",
  INVALID_QUANTITY: "One of the quantities in your bag is invalid.",
  PRODUCT_UNAVAILABLE: "An item in your bag is no longer available. Please remove it and try again.",
  PAYMENT_METHOD_DISABLED: "That payment method isn't available right now.",
};

function clean(value: FormDataEntryValue | null, max = 200) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const fields = {
    customer_name: clean(formData.get("customer_name"), 120),
    email: clean(formData.get("email"), 160),
    phone: clean(formData.get("phone"), 40),
    address_line: clean(formData.get("address_line"), 300),
    city: clean(formData.get("city"), 100),
    province: clean(formData.get("province"), 100),
    postal_code: clean(formData.get("postal_code"), 20),
    notes: clean(formData.get("notes"), 500),
  };
  const paymentMethod = clean(formData.get("payment_method"), 10);
  const paymentReference = clean(formData.get("payment_reference"), 80);

  if (!fields.customer_name || !fields.phone || !fields.address_line || !fields.city || !fields.province) {
    return { error: "Please fill in all required fields.", fields };
  }
  if (!/^\S+@\S+\.\S+$/.test(fields.email)) {
    return { error: "Please enter a valid email address.", fields };
  }
  if (!["cod", "gcash", "maya"].includes(paymentMethod)) {
    return { error: "Please choose a payment method.", fields };
  }

  let items: { variant_id: string; quantity: number }[];
  try {
    const parsed = JSON.parse(clean(formData.get("items"), 20000) || "[]") as { variantId: string; quantity: number }[];
    items = parsed
      .filter((i) => typeof i.variantId === "string" && Number.isInteger(i.quantity))
      .map((i) => ({ variant_id: i.variantId, quantity: i.quantity }));
  } catch {
    return { error: "Your bag couldn't be read. Please refresh and try again.", fields };
  }
  if (!items.length) return { error: ERRORS.CART_EMPTY, fields };
  if (items.length > 50) return { error: "Too many different items in one order.", fields };

  const admin = createAdminClient();
  const { user } = await getSession();

  // Proof of payment for e-wallets
  let proofPath: string | null = null;
  if (paymentMethod !== "cod") {
    const proof = formData.get("payment_proof");
    if (!(proof instanceof File) || proof.size === 0) {
      return { error: "Please upload a screenshot of your payment.", fields };
    }
    const ext = PROOF_TYPES[proof.type];
    if (!ext) return { error: "Proof of payment must be a JPG, PNG, WEBP or HEIC image.", fields };
    if (proof.size > MAX_PROOF_BYTES) return { error: "Proof of payment must be under 4 MB.", fields };

    proofPath = `${STORE_ID}/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await admin.storage
      .from("payment-proofs")
      .upload(proofPath, proof, { contentType: proof.type, upsert: false });
    if (uploadError) {
      console.error("[placeOrder] proof upload", uploadError);
      return { error: "We couldn't upload your proof of payment. Please try again.", fields };
    }
  }

  const { data: orderId, error } = await admin.rpc("place_order", {
    p_store_id: STORE_ID,
    p_user_id: user?.id ?? null,
    p_customer: fields,
    p_payment_method: paymentMethod,
    p_payment_reference: paymentReference,
    p_payment_proof_path: proofPath,
    p_items: items,
  });

  if (error || !orderId) {
    if (proofPath) await admin.storage.from("payment-proofs").remove([proofPath]);
    const code = error?.message ?? "";
    if (code.startsWith("OUT_OF_STOCK:")) {
      return {
        error: `Sorry, "${code.slice("OUT_OF_STOCK:".length)}" doesn't have enough stock left. Please update your bag.`,
        fields,
      };
    }
    console.error("[placeOrder]", error);
    return { error: ERRORS[code] ?? "Something went wrong placing your order. Please try again.", fields };
  }

  // Keep the customer's contact details for next time
  if (user) {
    await admin
      .from("profiles")
      .update({ full_name: fields.customer_name, phone: fields.phone })
      .eq("id", user.id);
  }

  updateTag(TAGS.catalog); // stock changed
  redirect(`/order/${orderId}?placed=1`);
}
