import { getTranslations } from "next-intl/server";
import { PAGE_TITLE } from "@/components/panel/ui";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

/** F219: naslov početne je ime lokala (kao na odobrenom ekranu); ako se ne može pročitati, „Panel lokala“. */
export async function HomeTitle() {
  const t = await getTranslations("Areas");
  const access = await getVenueAccess();
  let name: string | null = null;
  if (access.kind === "allowed") {
    const supabase = await createClient();
    const r = await supabase.from("venues").select("name").eq("id", access.venueId).maybeSingle();
    if (r.error) reportFailure("panel: venue name load failed", r.error);
    name = r.data?.name ?? null;
  }
  return <h1 className={`${PAGE_TITLE} [overflow-wrap:anywhere]`}>{name ?? t("panel")}</h1>;
}
