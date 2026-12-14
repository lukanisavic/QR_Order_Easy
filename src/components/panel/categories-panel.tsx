"use client";

import { useMemo } from "react";
import { categoryProductCountAction, createCategoryAction, deleteCategoryAction, renameCategoryAction, reorderCategoriesAction } from "@/app/panel/kategorije/actions";
import { confirmCategoryImageAction, selectGalleryImageAction } from "@/app/panel/kategorije/image-action";
import { CategoriesManager, type CategoryRow } from "@/components/panel/categories-manager";
import { IMAGE_BUCKET } from "@/lib/menu/category-image";
import { uploadCategoryImageDirect } from "@/lib/menu/category-image-client";
import { compressImage } from "@/lib/menu/image-compress";
import { createClient } from "@/lib/supabase/client";

/** Klijentski omotač: slika ide iz browsera pravo u Storage, server action dobija samo putanju. */
export function CategoriesPanel({ categories, venueId }: { categories: CategoryRow[]; venueId: string }) {
  const actions = useMemo(
    () => ({
      create: createCategoryAction,
      rename: renameCategoryAction,
      remove: deleteCategoryAction,
      reorder: reorderCategoriesAction,
      productCount: categoryProductCountAction,
      selectGalleryImage: selectGalleryImageAction,
      uploadImage: (fd: FormData) =>
        uploadCategoryImageDirect(
          {
            compress: compressImage,
            storageUpload: async (path, blob) => {
              const r = await createClient().storage.from(IMAGE_BUCKET).upload(path, blob, { contentType: "image/webp", upsert: false });
              return { error: r.error as { message?: string; statusCode?: string | number } | null };
            },
            confirm: confirmCategoryImageAction,
            newId: () => crypto.randomUUID(),
          },
          venueId,
          fd,
        ),
    }),
    [venueId],
  );
  return <CategoriesManager categories={categories} actions={actions} />;
}
