import { getTranslations } from "next-intl/server";
import { createStaffAction } from "@/app/panel/zaposleni/actions";
import { StaffForm } from "@/components/panel/staff-form";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";

/** Server komponenta: zaposleni samo trenutnog lokala (RLS je druga linija odbrane). */
export async function StaffSection() {
  const t = await getTranslations("PanelStaff");
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const r = await supabase.from("profiles").select("id, username").eq("venue_id", access.venueId).eq("role", "staff").order("username", { ascending: true });
  return (
    <div className="flex flex-col gap-4" data-testid="staff-section">
      <h1 className="text-xl font-semibold">{t("title")}</h1>
      <StaffForm action={createStaffAction} />
      {r.error ? (
        <p role="alert" className="text-destructive" data-testid="staff-load-error">
          {t("loadError")}
        </p>
      ) : (r.data ?? []).length === 0 ? (
        <p data-testid="staff-empty">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-1" data-testid="staff-list">
          {(r.data ?? []).map((s) => (
            <li key={s.id} className="rounded border px-3 py-2">
              {s.username}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
