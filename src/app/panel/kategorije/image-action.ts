"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import {
  confirmCategoryImage,
  type ImageDeps,
  type ImageResult,
} from "@/lib/menu/category-image";
import { selectGalleryImage } from "@/lib/menu/category-gallery";
import { buildImageDeps } from "@/lib/menu/image-deps";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

async function buildDeps(): Promise<ImageDeps> {
  const supabase = await createClient();
  const access = await getVenueAccess(supabase);
  return buildImageDeps(supabase, async () =>
    access.kind === "allowed" && access.role === "owner" ? { venueId: access.venueId } : null,
  );
}

/** Prima samo putanju već otpremljene slike (tijelo zahtjeva je mali JSON, ne slika). */
export async function confirmCategoryImageAction(input: {
  categoryId: string;
  path: string;
}): Promise<ImageResult> {
  try {
    const result = await confirmCategoryImage(await buildDeps(), input?.categoryId, input?.path);
    if (result.ok) revalidatePath("/panel/kategorije");
    else if (result.error === "generic")
      Sentry.captureMessage("category image confirm failed");
    return result;
  } catch (e) {
    reportFailure("category image action threw", e);
    return { ok: false, error: "generic" };
  }
}

export async function selectGalleryImageAction(input: {
  categoryId: string;
  key: string;
}): Promise<ImageResult> {
  try {
    const result = await selectGalleryImage(
      await buildDeps(),
      input?.categoryId,
      input?.key,
    );
    if (result.ok) revalidatePath("/panel/kategorije");
    else if (result.error === "generic")
      Sentry.captureMessage("category gallery select failed");
    return result;
  } catch (e) {
    reportFailure("category image action threw", e);
    return { ok: false, error: "generic" };
  }
}
