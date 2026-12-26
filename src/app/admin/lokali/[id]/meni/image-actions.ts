"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { adminMenuPath, resolveMenuActor } from "@/lib/admin/menu-actor";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { selectGalleryImage } from "@/lib/menu/category-gallery";
import { confirmCategoryImage, type ImageResult } from "@/lib/menu/category-image";
import { buildImageDeps } from "@/lib/menu/image-deps";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

/** Prvi argument je id lokala (vezan na serveru); uloga superadmin se provjerava na serveru, Storage/RLS politike su druga linija odbrane. */
async function depsFor(venueId: unknown) {
  const supabase = await createClient();
  const access = await getVenueAccess(supabase);
  const actor = resolveMenuActor(access.kind === "superadmin", venueId);
  return buildImageDeps(supabase, async () => actor);
}

export async function adminConfirmCategoryImageAction(venueId: string, input: { categoryId: string; path: string }): Promise<ImageResult> {
  try {
    const r = await confirmCategoryImage(await depsFor(venueId), input?.categoryId, input?.path);
    if (r.ok) revalidatePath(adminMenuPath(venueId));
    else if (r.error === "generic") Sentry.captureMessage("admin category image confirm failed");
    return r;
  } catch (e) {
    reportFailure("category image action threw", e);
    return { ok: false, error: "generic" };
  }
}

export async function adminSelectGalleryImageAction(venueId: string, input: { categoryId: string; key: string }): Promise<ImageResult> {
  try {
    const r = await selectGalleryImage(await depsFor(venueId), input?.categoryId, input?.key);
    if (r.ok) revalidatePath(adminMenuPath(venueId));
    else if (r.error === "generic") Sentry.captureMessage("admin category gallery select failed");
    return r;
  } catch (e) {
    reportFailure("category image action threw", e);
    return { ok: false, error: "generic" };
  }
}
