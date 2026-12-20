import * as Sentry from "@sentry/nextjs";
import { requireRole } from "@/lib/auth/venue-access.server";
import { fetchServedPage, type HistoryPage } from "@/lib/staff/history-query";
import { currentHistoryCutoff } from "@/lib/staff/history";
import { createClient } from "@/lib/supabase/server";
import { HistoryList } from "./history-list";

/** F060: server komponenta; provjera uloge i lokala, prva stranica posluženih samo za lokal korisnika (RLS + filter). */
export async function StaffHistory() {
  const access = await requireRole("osoblje");
  if (access.kind !== "allowed") return null;
  const cutoff = currentHistoryCutoff();
  let first: HistoryPage | null = null;
  try {
    first = await fetchServedPage(await createClient(), access.venueId, { cutoff, cursor: null });
  } catch (e) {
    Sentry.captureException(e);
  }
  return <HistoryList venueId={access.venueId} cutoff={cutoff} initial={first} />;
}
