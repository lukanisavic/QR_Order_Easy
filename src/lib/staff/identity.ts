import * as Sentry from "@sentry/nextjs";
import { createClient } from "@/lib/supabase/server";

export type StaffIdentity = { username: string; venueName: string | null };

/** F218: korisničko ime i lokal prijavljenog za podnožje bočne trake (RLS: vlastiti profil i lokal). Greška ne ruši panel. */
export async function fetchStaffIdentity(): Promise<StaffIdentity | null> {
  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return null;
    const { data, error } = await supabase.from("profiles").select("username, venues(name)").eq("id", auth.user.id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    // Bez generisanih tipova klijent ne zna da je veza „više prema jednom“.
    const venue = data.venues as unknown as { name: string } | null;
    return { username: data.username, venueName: venue?.name ?? null };
  } catch (e) {
    Sentry.captureException(e);
    return null;
  }
}
