"use server";

import * as Sentry from "@sentry/nextjs";
import { changePassword, type ChangePasswordResult } from "@/lib/auth/change-password";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { reportFailure } from "@/lib/report-failure";
import { createClient } from "@/lib/supabase/server";

/** Server action: sesija se ponovo provjerava na serveru (ne oslanja se na stranicu/layout). */
export async function changePasswordAction(_prev: ChangePasswordResult | null, formData: FormData): Promise<ChangePasswordResult> {
  const raw = {
    currentPassword: String(formData.get("currentPassword") ?? ""),
    newPassword: String(formData.get("newPassword") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  };
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    if (!isAccountAllowed(access)) return { ok: false, error: "forbidden" };
    return await changePassword(
      {
        getUser: async () => (await supabase.auth.getUser()).data.user,
        verify: (email, password) => supabase.auth.signInWithPassword({ email, password }),
        update: (password) => supabase.auth.updateUser({ password }),
        revokeOthers: () => supabase.auth.signOut({ scope: "others" }),
        onRevokeFailed: (cause) => reportFailure("password changed but other sessions were not revoked", cause),
      },
      raw,
    );
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

function isAccountAllowed(access: Awaited<ReturnType<typeof getVenueAccess>>): boolean {
  return access.kind === "superadmin" || access.kind === "allowed";
}

