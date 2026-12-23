"use server";

import * as Sentry from "@sentry/nextjs";
import { headers } from "next/headers";
import { clientIp } from "@/lib/auth/client-ip";
import { submitContact, type ContactResult, type ContactValues } from "@/lib/landing/contact";
import { createAdminClient } from "@/lib/supabase/admin";

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

/** Kontakt forma sa landing stranice (anonimni posjetilac). Sva logika je u src/lib/landing/contact.ts.
 *  Uz svaku grešku vraća unesene vrijednosti, da forma ne izgubi unos nakon greške. */
export async function submitContactAction(_prev: ContactResult | null, formData: FormData): Promise<ContactResult> {
  const values: ContactValues = { name: text(formData.get("name")), venueName: text(formData.get("venueName")), contact: text(formData.get("contact")), message: text(formData.get("message")) };
  try {
    const ip = clientIp(await headers());
    const r = await submitContact(
      createAdminClient(),
      { name: formData.get("name"), venueName: formData.get("venueName"), contact: formData.get("contact"), message: formData.get("message"), website: formData.get("website") },
      ip,
    );
    return r.ok ? r : { ...r, values };
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic", values };
  }
}
