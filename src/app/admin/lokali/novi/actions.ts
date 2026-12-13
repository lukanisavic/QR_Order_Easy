"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { createVenueByAdmin, type CreateVenueResult } from "@/lib/admin/create-venue";
import { registerOwner } from "@/lib/auth/register-owner";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Uloga se provjerava na serveru prije bilo kakve izmjene; admin klijent se koristi tek nakon toga. */
export async function createVenueAction(_prev: CreateVenueResult | null, formData: FormData): Promise<CreateVenueResult> {
  const raw = {
    username: String(formData.get("username") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    venueName: String(formData.get("venueName") ?? ""),
  };
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const result = await createVenueByAdmin(
      {
        isSuperadmin: async () => access.kind === "superadmin",
        register: (r, opts) => registerOwner(createAdminClient(), r, opts),
        now: () => new Date(),
      },
      raw,
    );
    if (result.ok) {
      revalidatePath("/admin");
      revalidatePath("/admin/lokali");
    }
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}
