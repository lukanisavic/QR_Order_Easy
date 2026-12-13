"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { IMAGE_BUCKET, uploadCategoryImage, type ImageDeps, type ImageResult } from "@/lib/menu/category-image";
import { createClient } from "@/lib/supabase/server";

export async function uploadCategoryImageAction(formData: FormData): Promise<ImageResult> {
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const bucket = supabase.storage.from(IMAGE_BUCKET);
    const deps: ImageDeps = {
      actor: async () => (access.kind === "allowed" && access.role === "owner" ? { venueId: access.venueId } : null),
      categoryExists: async (venueId, id) => {
        const r = await supabase.from("categories").select("id").eq("id", id).eq("venue_id", venueId).maybeSingle();
        return r.error ? null : r.data !== null;
      },
      upload: async (path, bytes, contentType) => {
        const r = await bucket.upload(path, bytes, { contentType, upsert: false });
        return r.error ? { url: null, error: r.error } : { url: bucket.getPublicUrl(path).data.publicUrl, error: null };
      },
      setImageUrl: async (venueId, id, url) => {
        const r = await supabase.from("categories").update({ image_url: url }).eq("id", id).eq("venue_id", venueId).select("id");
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
        const r = await supabase.from("categories").select("image_url").eq("id", id).eq("venue_id", venueId).maybeSingle();
        return r.data?.image_url ?? null;
      },
    };
    const result = await uploadCategoryImage(deps, formData.get("categoryId"), formData.get("file"), () => crypto.randomUUID());
    if (result.ok) revalidatePath("/panel/kategorije");
    else if (result.error === "generic") Sentry.captureMessage("category image upload failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}
