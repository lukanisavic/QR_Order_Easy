"use server";

import * as Sentry from "@sentry/nextjs";
import { headers } from "next/headers";
import { clientIp } from "@/lib/auth/client-ip";
import { submitContact, type ContactResult } from "@/lib/landing/contact";
import { createAdminClient } from "@/lib/supabase/admin";

/** Kontakt forma sa landing stranice (anonimni posjetilac). Sva logika je u src/lib/landing/contact.ts. */
export async function submitContactAction(_prev: ContactResult | null, formData: FormData): Promise<ContactResult> {
  try {
    const ip = clientIp(await headers());
    return await submitContact(
      createAdminClient(),
      { name: formData.get("name"), venueName: formData.get("venueName"), contact: formData.get("contact"), message: formData.get("message"), website: formData.get("website") },
      ip,
    );
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}
