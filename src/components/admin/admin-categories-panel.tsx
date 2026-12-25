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
import { useCategoryUpload } from "@/components/panel/use-category-upload";
import type { MenuGroup } from "@/lib/menu/groups";

/** Klijentski omotač za superadmina (folder i akcije izabranog lokala). */
export function AdminCategoriesPanel({ categories, venueId, firstGroup }: { categories: CategoryRow[]; venueId: string; firstGroup?: MenuGroup }) {
  const confirm = useMemo(() => adminConfirmCategoryImageAction.bind(null, venueId), [venueId]);
  const uploadImage = useCategoryUpload(venueId, confirm);
  const actions = useMemo(
    () => ({
      create: adminCreateCategoryAction.bind(null, venueId),
      rename: adminRenameCategoryAction.bind(null, venueId),
      remove: adminDeleteCategoryAction.bind(null, venueId),
      reorder: adminReorderCategoriesAction.bind(null, venueId),
      productCount: adminCategoryProductCountAction.bind(null, venueId),
      selectGalleryImage: adminSelectGalleryImageAction.bind(null, venueId),
      uploadImage,
    }),
    [venueId, uploadImage],
  );
  return <CategoriesManager categories={categories} actions={actions} firstGroup={firstGroup} />;
}
