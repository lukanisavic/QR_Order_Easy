"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminMenuPath, resolveMenuActor } from "@/lib/admin/menu-actor";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createCategory, deleteCategory, renameCategory, reorderCategories, type CategoryDeps, type CategoryResult, type ReorderDeps } from "@/lib/menu/categories";
import { IMAGE_BUCKET } from "@/lib/menu/category-image";
import { storedImagePath } from "@/lib/storage/stored-image";
import { createProduct, deleteProduct, setProductHidden, updateProduct, updateProductPrice, type ProductDeps, type ProductPatchDeps, type ProductResult } from "@/lib/menu/products";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

/** Sve akcije: prvi argument je id lokala (vezan na serveru), uloga superadmin se provjerava na serveru, RLS je druga linija odbrane. */
async function actorFor(venueId: unknown) {
  const supabase = await createClient();
  const access = await getVenueAccess(supabase);
  return { supabase, actor: resolveMenuActor(access.kind === "superadmin", venueId) };
}

async function runCategory(venueId: string, fn: (deps: CategoryDeps) => Promise<CategoryResult>): Promise<CategoryResult> {
  try {
    const { supabase, actor } = await actorFor(venueId);
    const deps: CategoryDeps = {
      actor: async () => actor,
      nextPosition: async (vid) => {
        const r = await supabase.from("categories").select("position").eq("venue_id", vid).order("position", { ascending: false }).limit(1);
        if (r.error) reportFailure("admin category: position query failed", r.error);
        return (r.data?.[0]?.position ?? 0) + 1;
      },
      insert: async (row) => ({ error: (await supabase.from("categories").insert(row)).error }),
      update: async (vid, id, name, menuGroup) => {
        const r = await supabase.from("categories").update({ name, ...(menuGroup && { menu_group: menuGroup }) }).eq("id", id).eq("venue_id", vid).select("id");
        return { data: r.data, error: r.error };
      },
      remove: async (vid, id) => {
        const r = await supabase.from("categories").delete().eq("id", id).eq("venue_id", vid).select("id");
        return { data: r.data, error: r.error };
      },
      // Brisanje slike kategorije iz Storage-a (inače ostaje siroče); greške idu u Sentry.
      currentImageUrl: async (vid, id) => {
        const r = await supabase.from("categories").select("image_url").eq("id", id).eq("venue_id", vid).maybeSingle();
        if (r.error) throw r.error;
        return r.data?.image_url ?? null;
      },
      pathFromUrl: storedImagePath,
      removeObject: async (path) => {
        const r = await supabase.storage.from(IMAGE_BUCKET).remove([path]);
        if (r.error) throw r.error;
      },
      reportError: (e) => Sentry.captureException(e),
    };
    const result = await fn(deps);
    if (result.ok) revalidatePath(adminMenuPath(venueId));
    else if (result.error === "generic") Sentry.captureMessage("admin category change failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

export async function adminCreateCategoryAction(venueId: string, input: unknown): Promise<CategoryResult> {
  return runCategory(venueId, (d) => createCategory(d, input));
}
export async function adminRenameCategoryAction(venueId: string, input: unknown): Promise<CategoryResult> {
  return runCategory(venueId, (d) => renameCategory(d, input));
}
export async function adminDeleteCategoryAction(venueId: string, input: unknown): Promise<CategoryResult> {
  return runCategory(venueId, (d) => deleteCategory(d, input));
}

export async function adminReorderCategoriesAction(venueId: string, input: unknown): Promise<CategoryResult> {
  try {
    const { supabase, actor } = await actorFor(venueId);
    const deps: ReorderDeps = {
      actor: async () => actor,
      listIds: async (vid) => {
        const r = await supabase.from("categories").select("id").eq("venue_id", vid);
        return r.error ? null : (r.data ?? []).map((c) => c.id);
      },
      applyOrder: async (vid, ids) => {
        const r = await supabase.rpc("reorder_categories", { p_venue_id: vid, p_ids: ids });
        return { count: typeof r.data === "number" ? r.data : null, error: r.error };
      },
    };
    const result = await reorderCategories(deps, input);
    if (result.ok) revalidatePath(adminMenuPath(venueId));
    else if (result.error === "generic") Sentry.captureMessage("admin category reorder failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

/** Svjež broj proizvoda kategorije za dijalog brisanja (superadmin, id lokala vezan na serveru). */
export async function adminCategoryProductCountAction(venueId: string, id: unknown): Promise<number | null> {
  try {
    if (typeof id !== "string" || !z.string().uuid().safeParse(id).success) return null;
    const { supabase, actor } = await actorFor(venueId);
    if (!actor) return null;
    const r = await supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id).eq("venue_id", actor.venueId);
    if (r.error) reportFailure("admin category: product count failed", r.error);
    return r.error ? null : (r.count ?? 0);
  } catch (e) {
    reportFailure("admin category: product count threw", e);
    return null;
  }
}

async function runProduct(venueId: string, fn: (deps: ProductDeps & ProductPatchDeps) => Promise<ProductResult>): Promise<ProductResult> {
  try {
    const { supabase, actor } = await actorFor(venueId);
    const deps: ProductDeps & ProductPatchDeps = {
      actor: async () => actor,
      categoryExists: async (vid, categoryId) => {
        const r = await supabase.from("categories").select("id").eq("id", categoryId).eq("venue_id", vid);
        if (r.error) reportFailure("admin product: category check failed", r.error);
        return r.error ? null : (r.data?.length ?? 0) > 0;
      },
      nextPosition: async (vid, categoryId) => {
        const r = await supabase.from("products").select("position").eq("venue_id", vid).eq("category_id", categoryId).order("position", { ascending: false }).limit(1);
        if (r.error) reportFailure("admin product: position query failed", r.error);
        return (r.data?.[0]?.position ?? 0) + 1;
      },
      insert: async (row) => ({ error: (await supabase.from("products").insert(row)).error }),
      update: async (vid, id, patch) => {
        const r = await supabase.from("products").update(patch).eq("id", id).eq("venue_id", vid).select("id");
        return { data: r.data, error: r.error };
      },
      patch: async (vid, id, patch) => {
        const r = await supabase.from("products").update(patch).eq("id", id).eq("venue_id", vid).select("id");
        return { data: r.data, error: r.error };
      },
      remove: async (vid, id) => {
        const r = await supabase.from("products").delete().eq("id", id).eq("venue_id", vid).select("id");
        return { data: r.data, error: r.error };
      },
    };
    const result = await fn(deps);
    if (result.ok) revalidatePath(adminMenuPath(venueId));
    else if (result.error === "generic") Sentry.captureMessage("admin product change failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

export async function adminCreateProductAction(venueId: string, input: unknown): Promise<ProductResult> {
  return runProduct(venueId, (d) => createProduct(d, input));
}
export async function adminUpdateProductAction(venueId: string, input: unknown): Promise<ProductResult> {
  return runProduct(venueId, (d) => updateProduct(d, input));
}
export async function adminDeleteProductAction(venueId: string, input: unknown): Promise<ProductResult> {
  return runProduct(venueId, (d) => deleteProduct(d, input));
}
export async function adminUpdateProductPriceAction(venueId: string, input: unknown): Promise<ProductResult> {
  return runProduct(venueId, (d) => updateProductPrice(d, input));
}
export async function adminSetProductHiddenAction(venueId: string, input: unknown): Promise<ProductResult> {
  return runProduct(venueId, (d) => setProductHidden(d, input));
}
