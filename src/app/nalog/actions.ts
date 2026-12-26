"use server";

import { changePassword, type ChangePasswordResult } from "@/lib/auth/change-password";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { isAuthOutage, reportFailure } from "@/lib/report-failure";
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
        getUser: async () => {
          const { data, error } = await supabase.auth.getUser();
          if (isAuthOutage(error)) throw error; // F226: kvar auth servisa nije „zabranjeno“
          return data.user;
        },
        verify: (email, password) => supabase.auth.signInWithPassword({ email, password }),
        update: (password) => supabase.auth.updateUser({ password }),
        revokeOthers: () => supabase.auth.signOut({ scope: "others" }),
        onFailure: (cause) => {
          if ((cause as { status?: number } | null)?.status !== 429) reportFailure("password change: auth unavailable", cause);
        },
        onRevokeFailed: (cause) => reportFailure("password changed but other sessions were not revoked", cause),
      },
      raw,
    );
  } catch (e) {
    reportFailure("password change threw", e);
    return { ok: false, error: "generic" };
  }
}

function isAccountAllowed(access: Awaited<ReturnType<typeof getVenueAccess>>): boolean {
  return access.kind === "superadmin" || access.kind === "allowed";
}

