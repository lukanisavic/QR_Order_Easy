import * as Sentry from "@sentry/nextjs";
import type { Area } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/venue-access.server";
import { fetchOverviewTables } from "@/lib/staff/tables-query";
import type { OverviewTable } from "@/lib/staff/tables";
import { createClient } from "@/lib/supabase/server";
import { TablesGrid } from "./tables-grid";

/** Server komponenta: provjera uloge i lokala, spisak stolova samo za lokal korisnika (RLS + filter). */
export async function StaffTables({ area = "osoblje" }: { area?: Area } = {}) {
  const access = await requireRole(area);
  if (access.kind !== "allowed") return null;
  let tables: OverviewTable[] | null = null;
  try {
    tables = await fetchOverviewTables(await createClient(), access.venueId);
  } catch (e) {
    Sentry.captureException(e);
  }
  return <TablesGrid venueId={access.venueId} initialTables={tables} />;
}
