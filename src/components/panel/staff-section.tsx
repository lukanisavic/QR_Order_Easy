import { getTranslations } from "next-intl/server";
import { createStaffAction, removeStaffAction, setStaffPasswordAction } from "@/app/panel/zaposleni/actions";
import { StaffList } from "@/components/panel/staff-list";
import { StaffForm } from "@/components/panel/staff-form";
import { EMPTY, ERROR_BOX, PAGE_TITLE } from "@/components/panel/ui";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

/** Server komponenta: zaposleni samo trenutnog lokala (RLS je druga linija odbrane). */
export async function StaffSection() {
  const t = await getTranslations("PanelStaff");
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const r = await supabase.from("profiles").select("id, username").eq("venue_id", access.venueId).eq("role", "staff").order("username", { ascending: true });
  if (r.error) reportFailure("panel: staff load failed", r.error);
  return (
    <div className="flex flex-col gap-5" data-testid="staff-section">
      <h1 className={PAGE_TITLE}>{t("title")}</h1>
      <div className="grid items-start gap-5 lg:grid-cols-2">
      <StaffForm action={createStaffAction} />
      {r.error ? (
        <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="staff-load-error">
          {t("loadError")}
        </p>
      ) : (r.data ?? []).length === 0 ? (
        <p className={EMPTY} data-testid="staff-empty">{t("empty")}</p>
      ) : (
        <StaffList staff={r.data ?? []} setPassword={setStaffPasswordAction} remove={removeStaffAction} />
      )}
      </div>
    </div>
  );
}
