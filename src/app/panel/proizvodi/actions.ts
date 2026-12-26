"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createProduct, deleteProduct, setProductHidden, updateProduct, updateProductPrice, type ProductDeps, type ProductPatchDeps, type ProductResult } from "@/lib/menu/products";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

async function run(fn: (deps: ProductDeps & ProductPatchDeps) => Promise<ProductResult>): Promise<ProductResult> {
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const deps: ProductDeps & ProductPatchDeps = {
      actor: async () => (access.kind === "allowed" && access.role === "owner" ? { venueId: access.venueId } : null),
      categoryExists: async (venueId, categoryId) => {
        const r = await supabase.from("categories").select("id").eq("id", categoryId).eq("venue_id", venueId);
        if (r.error) reportFailure("product: category check failed", r.error);
        return r.error ? null : (r.data?.length ?? 0) > 0;
      },
      nextPosition: async (venueId, categoryId) => {
        const r = await supabase.from("products").select("position").eq("venue_id", venueId).eq("category_id", categoryId).order("position", { ascending: false }).limit(1);
        if (r.error) reportFailure("product: position query failed", r.error);
        return (r.data?.[0]?.position ?? 0) + 1;
      },
      insert: async (row) => ({ error: (await supabase.from("products").insert(row)).error }),
      update: async (venueId, id, patch) => {
        const r = await supabase.from("products").update(patch).eq("id", id).eq("venue_id", venueId).select("id");
        return { data: r.data, error: r.error };
      },
      patch: async (venueId, id, patch) => {
        const r = await supabase.from("products").update(patch).eq("id", id).eq("venue_id", venueId).select("id");
        return { data: r.data, error: r.error };
      },
      remove: async (venueId, id) => {
        const r = await supabase.from("products").delete().eq("id", id).eq("venue_id", venueId).select("id");
        return { data: r.data, error: r.error };
      },
    };
    const result = await fn(deps);
    if (result.ok) revalidatePath("/panel/proizvodi");
    else if (result.error === "generic") Sentry.captureMessage("product change failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

export async function createProductAction(input: unknown): Promise<ProductResult> {
  return run((d) => createProduct(d, input));
}
export async function updateProductAction(input: unknown): Promise<ProductResult> {
  return run((d) => updateProduct(d, input));
}
export async function deleteProductAction(input: unknown): Promise<ProductResult> {
  return run((d) => deleteProduct(d, input));
}
export async function updateProductPriceAction(input: unknown): Promise<ProductResult> {
  return run((d) => updateProductPrice(d, input));
}
export async function setProductHiddenAction(input: unknown): Promise<ProductResult> {
  return run((d) => setProductHidden(d, input));
}
