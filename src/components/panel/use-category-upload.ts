"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { warmGuestImage } from "@/lib/guest/image-variants";
import { IMAGE_BUCKET, type ImageResult } from "@/lib/menu/category-image";
import { uploadCategoryImageDirect } from "@/lib/menu/category-image-client";
import { compressImage } from "@/lib/menu/image-compress";
import { storedImagePath, storedImageUrl } from "@/lib/storage/stored-image";
import { createClient } from "@/lib/supabase/client";

/** Zajedničko za vlasnika i superadmina: slika ide iz browsera pravo u Storage, server action dobija samo putanju. */
export function useCategoryUpload(venueId: string, confirm: (input: { categoryId: string; path: string }) => Promise<ImageResult>) {
  const router = useRouter();
  return useCallback(
    async (fd: FormData) => {
      let uploaded: string | null = null;
      const r = await uploadCategoryImageDirect(
        {
          compress: compressImage,
          storageUpload: async (path, blob) => {
            uploaded = path;
            const u = await createClient().storage.from(IMAGE_BUCKET).upload(path, blob, { contentType: blob.type, upsert: false });
            return { error: u.error as { message?: string; statusCode?: string | number } | null };
          },
          storageRemove: async (path) => {
            const u = await createClient().storage.from(IMAGE_BUCKET).remove([path]);
            if (u.error) throw u.error;
          },
          confirm,
          readStoredImage: async (categoryId) => {
            const q = await createClient().from("categories").select("image_url").eq("id", categoryId).eq("venue_id", venueId).maybeSingle();
            if (q.error) throw q.error;
            return storedImagePath(q.data?.image_url ?? null) ?? q.data?.image_url ?? null;
          },
          newId: () => crypto.randomUUID(),
        },
        venueId,
        fd,
      );
      // I poslije izgubljenog odgovora (slika ipak sačuvana) lista mora pokazati novu sliku.
      if (r.ok) {
        router.refresh();
        // F209 (AS-119): prvi gost ne plaća obradu slike. Ne čeka se: spora ili neuspjela obrada ne dira snimanje.
        void warmGuestImage("category", storedImageUrl(uploaded));
      }
      return r;
    },
    [venueId, confirm, router],
  );
}
