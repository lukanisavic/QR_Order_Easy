"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import {
  IMAGE_BUCKET,
  confirmCategoryImage,
  type ImageDeps,
  type ImageResult,
} from "@/lib/menu/category-image";
import { selectGalleryImage } from "@/lib/menu/category-gallery";
import { createClient } from "@/lib/supabase/server";

async function buildDeps(): Promise<ImageDeps> {
  const supabase = await createClient();
  const access = await getVenueAccess(supabase);
  const bucket = supabase.storage.from(IMAGE_BUCKET);
  const deps: ImageDeps = {
    actor: async () =>
      access.kind === "allowed" && access.role === "owner"
        ? { venueId: access.venueId }
        : null,
    categoryExists: async (venueId, id) => {
      const r = await supabase
        .from("categories")
        .select("id")
        .eq("id", id)
        .eq("venue_id", venueId)
        .maybeSingle();
      return r.error ? null : r.data !== null;
    },
    download: async (path) => {
      const r = await bucket.download(path);
      return r.error || !r.data ? null : new Uint8Array(await r.data.arrayBuffer());
    },
    publicUrl: (path) => bucket.getPublicUrl(path).data.publicUrl,
    setImageUrl: async (venueId, id, url) => {
      const r = await supabase
        .from("categories")
        .update({ image_url: url })
        .eq("id", id)
        .eq("venue_id", venueId)
        .select("id");
      return { data: r.data, error: r.error };
    },
    removeObject: async (path) => {
      await bucket.remove([path]);
    },
    pathFromUrl: (url) => {
      const marker = `/${IMAGE_BUCKET}/`;
      const i = url.indexOf(marker);
      return i < 0 ? null : url.slice(i + marker.length);
    },
    currentUrl: async (venueId, id) => {
      const r = await supabase
        .from("categories")
        .select("image_url")
        .eq("id", id)
        .eq("venue_id", venueId)
        .maybeSingle();
      return r.data?.image_url ?? null;
    },
  };
  return deps;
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
    Sentry.captureException(e);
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
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}
