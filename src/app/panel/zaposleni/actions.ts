"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createStaff, removeStaff, setStaffPassword, type StaffManageResult, type StaffResult } from "@/lib/auth/staff";
import { createAdminClient } from "@/lib/supabase/admin";

/** Samo vlasnik odobrenog lokala; nalog se pravi serverskim (secret) ključem, uvijek u lokalu vlasnika. */
export async function createStaffAction(_prev: StaffResult | null, formData: FormData): Promise<StaffResult> {
  try {
    const access = await getVenueAccess();
    const actor = access.kind === "allowed" && access.role === "owner" ? { venueId: access.venueId } : null;
    const result = await createStaff(createAdminClient(), actor, {
      username: String(formData.get("username") ?? ""),
      password: String(formData.get("password") ?? ""),
    });
    if (result.ok) revalidatePath("/panel/zaposleni");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

async function ownerActor() {
  const access = await getVenueAccess();
  return access.kind === "allowed" && access.role === "owner" ? { venueId: access.venueId } : null;
}

/** Nova lozinka zaposlenom; provjerava se da je pozivalac vlasnik istog lokala kao zaposleni. */
export async function setStaffPasswordAction(staffId: string, password: string): Promise<StaffManageResult> {
  try {
    return await setStaffPassword(createAdminClient(), await ownerActor(), staffId, password);
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

/** Uklanjanje zaposlenog (brisanje naloga); samo vlasnik istog lokala. */
export async function removeStaffAction(staffId: string): Promise<StaffManageResult> {
  try {
    const result = await removeStaff(createAdminClient(), await ownerActor(), staffId);
    if (result.ok) revalidatePath("/panel/zaposleni");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}
