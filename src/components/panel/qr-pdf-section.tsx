import * as Sentry from "@sentry/nextjs";
import { getTranslations } from "next-intl/server";
import { storedImageUrl } from "@/lib/storage/stored-image";
import { QrPdfExport } from "@/components/panel/qr-pdf-export";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";

/** Server komponenta: aktivni stolovi i logo samo trenutnog lokala (RLS je druga linija odbrane). */
export async function QrPdfSection() {
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const [tables, venue] = await Promise.all([
    supabase.from("tables").select("name, token").eq("venue_id", access.venueId).eq("is_active", true).order("number", { ascending: true }),
    supabase.from("venues").select("name, logo_url").eq("id", access.venueId).maybeSingle(),
  ]);
  if (tables.error) {
    Sentry.captureMessage("QR PDF: upit stolova nije uspio", "error");
    const t = await getTranslations("PanelQrPdf");
    return (
      <p className="mt-5 rounded-2xl border-2 border-destructive bg-card p-4 text-base text-destructive" role="alert" data-testid="qr-pdf-tables-error">
        {t("errors.tablesFailed")}
      </p>
    );
  }
  return <QrPdfExport venueName={venue.data?.name ?? ""} tables={(tables.data ?? []).map((x) => ({ name: x.name, token: x.token }))} logoUrl={storedImageUrl(venue.data?.logo_url)} />;
}
