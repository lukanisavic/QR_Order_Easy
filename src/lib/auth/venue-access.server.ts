import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { panelRedirectFor, resolveVenueAccess, type VenueAccess } from "./venue-access";

/** Čita prijavljenog korisnika, njegov profil i status lokala (RLS: samo vlastiti redovi). */
export async function getVenueAccess(): Promise<VenueAccess> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { kind: "anonymous" };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, venue_id")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (!profile) return { kind: "no-profile" };
  let status = null;
  if (profile.venue_id) {
    const { data: venue } = await supabase.from("venues").select("status").eq("id", profile.venue_id).maybeSingle();
    status = venue?.status ?? null;
  }
  return resolveVenueAccess(profile, status);
}

/** Za panel (F016/F017): preusmjerava pending/rejected/disabled vlasnike na /na-cekanju. */
export async function requirePanelAccess(): Promise<VenueAccess> {
  const access = await getVenueAccess();
  const to = panelRedirectFor(access);
  if (to) redirect(to);
  return access;
}
