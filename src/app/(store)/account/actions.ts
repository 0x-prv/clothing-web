"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth";

export type ProfileState = { ok?: boolean; error?: string } | null;

export async function updateProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const { supabase, user } = await requireUser();
  const full_name = String(formData.get("full_name") ?? "").trim().slice(0, 120);
  const phone = String(formData.get("phone") ?? "").trim().slice(0, 40);

  const { error } = await supabase.from("profiles").update({ full_name, phone }).eq("id", user.id);
  if (error) return { error: "Couldn't save your details. Please try again." };
  refresh();
  return { ok: true };
}
