import * as Sentry from "@sentry/nextjs";
import { IMAGE_BUCKET, type ImageDeps } from "@/lib/menu/category-image";
import { isStorageOutage, reportFailure } from "@/lib/report-failure";
import { storedImagePath } from "@/lib/storage/stored-image";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Zajedničke zavisnosti za sliku kategorije; ko smije i za koji lokal odlučuje `actor` (vlasnik ili superadmin). */
export function buildImageDeps(supabase: SupabaseClient, actor: ImageDeps["actor"]): ImageDeps {
  const bucket = supabase.storage.from(IMAGE_BUCKET);
  return {
    actor,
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
      // F226: kvar Storage-a baca (akcija prijavi i vrati opštu grešku); nepostojeći fajl je null
      if (isStorageOutage(r.error)) throw r.error;
      if (r.error) Sentry.captureException(r.error);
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
      const r = await bucket.remove([path]);
      if (r.error) Sentry.captureException(r.error);
    },
    pathFromUrl: storedImagePath,
    currentUrl: async (venueId, id) => {
      const r = await supabase
        .from("categories")
        .select("image_url")
        .eq("id", id)
        .eq("venue_id", venueId)
        .maybeSingle();
      if (r.error) throw r.error;
      return r.data?.image_url ?? null;
    },
    referencedPaths: async (venueId) => {
      const r = await supabase
        .from("categories")
        .select("image_url", { count: "exact" })
        .eq("venue_id", venueId)
        .not("image_url", "is", null);
      if (r.error) throw r.error;
      // Skraćen odgovor (ograničenje broja redova) bi neke slike u upotrebi proglasio siročićima.
      if (r.count === null || r.data.length < r.count) throw new Error("incomplete category image list");
      return new Set(r.data.flatMap((c) => storedImagePath(c.image_url as string) ?? []));
    },
    listImageObjects: async (venueId) => {
      const r = await bucket.list(`${venueId}/categories`, { limit: 1000, sortBy: { column: "created_at", order: "asc" } });
      if (r.error) throw r.error;
      return r.data.filter((o) => o.name).map((o) => ({ path: `${venueId}/categories/${o.name}`, createdAt: o.created_at ?? null }));
    },
    reportError: (e) => reportFailure("category image cleanup failed", e),
  };
}
