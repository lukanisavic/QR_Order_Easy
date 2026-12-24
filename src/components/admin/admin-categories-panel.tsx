"use client";

import { useMemo } from "react";
import {
  adminCategoryProductCountAction,
  adminCreateCategoryAction,
  adminDeleteCategoryAction,
  adminRenameCategoryAction,
  adminReorderCategoriesAction,
} from "@/app/admin/lokali/[id]/meni/actions";
import { adminConfirmCategoryImageAction, adminSelectGalleryImageAction } from "@/app/admin/lokali/[id]/meni/image-actions";
import { CategoriesManager, type CategoryRow } from "@/components/panel/categories-manager";
import { IMAGE_BUCKET } from "@/lib/menu/category-image";
import { uploadCategoryImageDirect } from "@/lib/menu/category-image-client";
import { compressImage } from "@/lib/menu/image-compress";
import { createClient } from "@/lib/supabase/client";

/** Klijentski omotač za superadmina: slika ide iz browsera pravo u Storage (folder izabranog lokala), server dobija samo putanju. */
export function AdminCategoriesPanel({ categories, venueId }: { categories: CategoryRow[]; venueId: string }) {
  const actions = useMemo(
    () => ({
      create: adminCreateCategoryAction.bind(null, venueId),
      rename: adminRenameCategoryAction.bind(null, venueId),
      remove: adminDeleteCategoryAction.bind(null, venueId),
      reorder: adminReorderCategoriesAction.bind(null, venueId),
      productCount: adminCategoryProductCountAction.bind(null, venueId),
      selectGalleryImage: adminSelectGalleryImageAction.bind(null, venueId),
      uploadImage: (fd: FormData) =>
        uploadCategoryImageDirect(
          {
            compress: compressImage,
            storageUpload: async (path, blob) => {
              const r = await createClient().storage.from(IMAGE_BUCKET).upload(path, blob, { contentType: blob.type, upsert: false });
              return { error: r.error as { message?: string; statusCode?: string | number } | null };
            },
            storageRemove: async (path) => {
              const r = await createClient().storage.from(IMAGE_BUCKET).remove([path]);
              if (r.error) throw r.error;
            },
            confirm: adminConfirmCategoryImageAction.bind(null, venueId),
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
