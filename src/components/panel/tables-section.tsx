import { getTranslations } from "next-intl/server";
import { addTablesAction, deleteTableAction, renameTableAction } from "@/app/panel/stolovi/actions";
import { TablesManager, type TableItem } from "@/components/panel/tables-manager";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";

/** Server komponenta: čita stolove samo trenutnog lokala (RLS je druga linija odbrane). */
export async function TablesSection() {
  const t = await getTranslations("PanelTables");
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const r = await supabase.from("tables").select("id, name, number, token").eq("venue_id", access.venueId).order("number", { ascending: true });
  if (r.error) {
    return (
      <p role="alert" className="text-destructive" data-testid="tables-error">
        {t("loadError")}
      </p>
    );
  }
  const tables: TableItem[] = (r.data ?? []).map((x) => ({ id: x.id, name: x.name, number: x.number, token: x.token }));
  return <TablesManager tables={tables} actions={{ add: addTablesAction, rename: renameTableAction, remove: deleteTableAction }} />;
}
