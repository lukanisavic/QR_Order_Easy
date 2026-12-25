"use client";

import { useMemo } from "react";
import { categoryProductCountAction, createCategoryAction, deleteCategoryAction, renameCategoryAction, reorderCategoriesAction } from "@/app/panel/kategorije/actions";
import { confirmCategoryImageAction, selectGalleryImageAction } from "@/app/panel/kategorije/image-action";
import { CategoriesManager, type CategoryRow } from "@/components/panel/categories-manager";
import { useCategoryUpload } from "@/components/panel/use-category-upload";
import type { MenuGroup } from "@/lib/menu/groups";

export function CategoriesPanel({ categories, venueId, firstGroup }: { categories: CategoryRow[]; venueId: string; firstGroup?: MenuGroup }) {
  const uploadImage = useCategoryUpload(venueId, confirmCategoryImageAction);
  const actions = useMemo(
    () => ({
      create: createCategoryAction,
      rename: renameCategoryAction,
      remove: deleteCategoryAction,
      reorder: reorderCategoriesAction,
      productCount: categoryProductCountAction,
      selectGalleryImage: selectGalleryImageAction,
      uploadImage,
    }),
    [uploadImage],
  );
  return <CategoriesManager categories={categories} actions={actions} firstGroup={firstGroup} />;
}
