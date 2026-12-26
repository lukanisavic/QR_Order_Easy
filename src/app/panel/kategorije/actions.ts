"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createCategory, deleteCategory, renameCategory, reorderCategories, type CategoryDeps, type CategoryResult, type ReorderDeps } from "@/lib/menu/categories";
import { IMAGE_BUCKET } from "@/lib/menu/category-image";
import { storedImagePath } from "@/lib/storage/stored-image";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

async function run(fn: (deps: CategoryDeps) => Promise<CategoryResult>): Promise<CategoryResult> {
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const deps: CategoryDeps = {
      actor: async () => (access.kind === "allowed" && access.role === "owner" ? { venueId: access.venueId } : null),
      nextPosition: async (venueId) => {
        const r = await supabase.from("categories").select("position").eq("venue_id", venueId).order("position", { ascending: false }).limit(1);
        if (r.error) reportFailure("category: position query failed", r.error);
        return (r.data?.[0]?.position ?? 0) + 1;
      },
      insert: async (row) => ({ error: (await supabase.from("categories").insert(row)).error }),
      update: async (venueId, id, name, menuGroup) => {
        const r = await supabase.from("categories").update({ name, ...(menuGroup && { menu_group: menuGroup }) }).eq("id", id).eq("venue_id", venueId).select("id");
        return { data: r.data, error: r.error };
      },
      remove: async (venueId, id) => {
        const r = await supabase.from("categories").delete().eq("id", id).eq("venue_id", venueId).select("id");
        return { data: r.data, error: r.error };
      },
      currentImageUrl: async (venueId, id) => {
        const r = await supabase.from("categories").select("image_url").eq("id", id).eq("venue_id", venueId).maybeSingle();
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
    if (result.ok) revalidatePath("/panel/kategorije");
    else if (result.error === "generic") Sentry.captureMessage("category change failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

export async function createCategoryAction(input: unknown): Promise<CategoryResult> {
  return run((d) => createCategory(d, input));
}
export async function renameCategoryAction(input: unknown): Promise<CategoryResult> {
  return run((d) => renameCategory(d, input));
}
export async function deleteCategoryAction(input: unknown): Promise<CategoryResult> {
  return run((d) => deleteCategory(d, input));
}

export async function reorderCategoriesAction(input: unknown): Promise<CategoryResult> {
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const deps: ReorderDeps = {
      actor: async () => (access.kind === "allowed" && access.role === "owner" ? { venueId: access.venueId } : null),
      listIds: async (venueId) => {
        const r = await supabase.from("categories").select("id").eq("venue_id", venueId);
        return r.error ? null : (r.data ?? []).map((c) => c.id);
      },
      applyOrder: async (venueId, ids) => {
        const r = await supabase.rpc("reorder_categories", { p_venue_id: venueId, p_ids: ids });
        return { count: typeof r.data === "number" ? r.data : null, error: r.error };
      },
    };
    const result = await reorderCategories(deps, input);
    if (result.ok) revalidatePath("/panel/kategorije");
    else if (result.error === "generic") Sentry.captureMessage("category reorder failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

/** Svjež broj proizvoda kategorije lokala vlasnika (za dijalog brisanja); null ako nije moguće. */
export async function categoryProductCountAction(id: unknown): Promise<number | null> {
  try {
    if (typeof id !== "string" || !z.string().uuid().safeParse(id).success) return null;
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    if (access.kind !== "allowed" || access.role !== "owner") return null;
    const r = await supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id).eq("venue_id", access.venueId);
    if (r.error) reportFailure("category: product count failed", r.error);
    return r.error ? null : (r.count ?? 0);
  } catch (e) {
    reportFailure("category: product count threw", e);
    return null;
  }
}
