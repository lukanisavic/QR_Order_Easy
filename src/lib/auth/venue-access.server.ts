import "server-only";
import { redirect } from "next/navigation";
import { isAuthOutage, reportFailure } from "@/lib/report-failure";
import { createClient } from "@/lib/supabase/server";
import { guardRedirect, type Area } from "./roles";
import { resolveVenueAccess, type VenueAccess } from "./venue-access";

/** Čita prijavljenog korisnika, njegov profil i status lokala (RLS: samo vlastiti redovi). */
export async function getVenueAccess(client?: Awaited<ReturnType<typeof createClient>>): Promise<VenueAccess> {
  const supabase = client ?? (await createClient());
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (isAuthOutage(authError)) reportFailure("venue access: auth check failed", authError);
  if (!auth.user) return { kind: "anonymous" };
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, venue_id")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (profileError) reportFailure("venue access: profile query failed", profileError);
  if (!profile) return { kind: "no-profile" };
  let status = null;
  if (profile.venue_id) {
    const { data: venue, error: venueError } = await supabase.from("venues").select("status").eq("id", profile.venue_id).maybeSingle();
    if (venueError) reportFailure("venue access: venue query failed", venueError);
    status = venue?.status ?? null;
  }
  return resolveVenueAccess(profile, status);
}

/** Autoritativna provjera u layoutu: pušta samo ulogu područja, ostale šalje na njihovu početnu. */
export async function requireRole(area: Area): Promise<VenueAccess> {
  const access = await getVenueAccess();
  const to = guardRedirect(access, area);
  if (to) redirect(to);
  return access;
}
