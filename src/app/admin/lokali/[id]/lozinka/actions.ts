"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { resetOwnerPassword, type ResetOwnerPasswordResult } from "@/lib/admin/reset-owner-password";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Uloga se provjerava na serveru prije nego što se uopšte napravi admin klijent. */
export async function resetOwnerPasswordAction(input: unknown): Promise<ResetOwnerPasswordResult> {
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const result = await resetOwnerPassword(
      {
        isSuperadmin: async () => access.kind === "superadmin",
        findOwnerId: async (venueId) => {
          const r = await createAdminClient().from("profiles").select("id").eq("venue_id", venueId).eq("role", "owner").limit(1).maybeSingle();
          return { data: r.data?.id ?? null, error: r.error };
        },
        setPassword: async (userId, password) => {
          const r = await createAdminClient().auth.admin.updateUserById(userId, { password });
          return { error: r.error };
        },
        revokeSessions: async (userId) => {
          const r = await createAdminClient().rpc("revoke_user_sessions", { p_user_id: userId });
          return { error: r.error };
        },
      },
      input,
    );
    if (result.ok) revalidatePath("/admin/lokali");
    else if (result.error === "generic" || result.error === "sessionsNotRevoked") Sentry.captureMessage("owner password reset failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}
