import { getTranslations } from "next-intl/server";
import { addTablesAction, deleteTableAction, renameTableAction, setTableActiveAction } from "@/app/panel/stolovi/actions";
import { TablesManager, type TableItem } from "@/components/panel/tables-manager";
import { ERROR_BOX } from "@/components/panel/ui";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

/** Server komponenta: čita stolove samo trenutnog lokala (RLS je druga linija odbrane). */
export async function TablesSection() {
  const t = await getTranslations("PanelTables");
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const [r, venue] = await Promise.all([
    supabase.from("tables").select("id, name, number, token, is_active").eq("venue_id", access.venueId).order("number", { ascending: true }),
    // F215: ime lokala ulazi u adresu QR koda; bez njega kod i dalje radi (lokal i sto određuje samo kod)
    supabase.from("venues").select("name").eq("id", access.venueId).maybeSingle(),
  ]);
  if (r.error) {
    reportFailure("panel: tables load failed", r.error);
    return (
      <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="tables-error">
        {t("loadError")}
      </p>
    );
  }
  if (venue.error) reportFailure("panel: venue name load failed", venue.error);
  const tables: TableItem[] = (r.data ?? []).map((x) => ({ id: x.id, name: x.name, number: x.number, token: x.token, isActive: x.is_active }));
  return <TablesManager venueName={venue.data?.name ?? ""} tables={tables} actions={{ add: addTablesAction, rename: renameTableAction, remove: deleteTableAction, setActive: setTableActiveAction }} />;
}
