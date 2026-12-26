import { storedImageUrl } from "@/lib/storage/stored-image";
import { getTranslations } from "next-intl/server";
import { CategoriesPanel } from "@/components/panel/categories-panel";
import type { CategoryRow } from "@/components/panel/categories-manager";
import { ERROR_BOX } from "@/components/panel/ui";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { toMenuGroup } from "@/lib/menu/groups";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

/** Server komponenta: čita kategorije samo trenutnog lokala (RLS je druga linija odbrane). */
export async function CategoriesSection() {
  const t = await getTranslations("PanelCategories");
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name, position, image_url, menu_group, products(count), venues(first_menu_group)")
    .eq("venue_id", access.venueId)
    .order("position", { ascending: true }).order("created_at", { ascending: true }).order("id", { ascending: true });
  if (error) {
    reportFailure("panel: categories load failed", error);
    return (
      <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="categories-error">
        {t("loadError")}
      </p>
    );
  }
  const rows: CategoryRow[] = (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    imageUrl: storedImageUrl(c.image_url),
    productCount: Array.isArray(c.products) ? (c.products[0]?.count ?? 0) : 0,
    menuGroup: toMenuGroup(c.menu_group),
  }));
  // Prva grupa lokala (za redosljed prikaza, kao kod gosta) stiže uz redove, bez posebnog upita.
  // Veza više-na-jedan: PostgREST vraća objekat (tip bez šeme ga vidi kao niz).
  const venue = data?.[0]?.venues as unknown as { first_menu_group?: unknown } | null | undefined;
  const firstGroup = toMenuGroup(venue?.first_menu_group);
  return <CategoriesPanel categories={rows} venueId={access.venueId} firstGroup={firstGroup} />;
}
