import { storedImageUrl } from "@/lib/storage/stored-image";
import { getTranslations } from "next-intl/server";
import { VenueSettingsForm } from "@/components/panel/venue-settings-form";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { toMenuGroup } from "@/lib/menu/groups";
import { createClient } from "@/lib/supabase/server";

/** Server komponenta: podešavanja samo trenutnog lokala (RLS je druga linija odbrane). */
export async function VenueSettingsSection() {
  const t = await getTranslations("PanelSettings");
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const r = await supabase.from("venues").select("id, name, logo_url, brand_color, first_menu_group").eq("id", access.venueId).maybeSingle();
  if (r.error || !r.data) {
    return (
      <p role="alert" className="text-destructive" data-testid="settings-load-error">
        {t("loadError")}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-4" data-testid="settings-section">
      <h1 className="text-xl font-semibold">{t("title")}</h1>
      <VenueSettingsForm venueId={r.data.id} name={r.data.name} logoUrl={storedImageUrl(r.data.logo_url)} brandColor={r.data.brand_color} firstGroup={toMenuGroup(r.data.first_menu_group)} />
    </div>
  );
}
