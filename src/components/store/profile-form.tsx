"use client";

import { useActionState } from "react";
import { updateProfile, type ProfileState } from "@/app/(store)/account/actions";

export function ProfileForm({ email, fullName, phone }: { email: string; fullName: string; phone: string }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, null);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label">Email</label>
        <p className="text-sm py-2">{email}</p>
      </div>
      <div>
        <label className="label" htmlFor="full_name">
          Full name
        </label>
        <input id="full_name" name="full_name" defaultValue={fullName} className="field" />
      </div>
      <div>
        <label className="label" htmlFor="phone">
          Mobile number
        </label>
        <input id="phone" name="phone" type="tel" defaultValue={phone} className="field" />
      </div>
      {state?.error && <p className="text-sm text-rose-700">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-700">Saved.</p>}
      <button type="submit" disabled={pending} className="btn btn-ghost w-full">
        {pending ? "Saving…" : "Save details"}
      </button>
    </form>
  );
}
