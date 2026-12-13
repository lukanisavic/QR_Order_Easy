import * as Sentry from "@sentry/nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { validateRegister, type RegisterResult } from "./register-schema";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdminClient = SupabaseClient<any, "public", any>;

/**
 * Kreira vlasnika: auth korisnik (email potvrđen, bez slanja mejlova) + lokal (pending) + profil (owner).
 * Prima admin klijenta (zaobilazi RLS). Ako bilo koji korak padne, sve kreirano se briše (bez siročadi).
 */
export async function registerOwner(admin: AdminClient, raw: unknown): Promise<RegisterResult> {
  const v = validateRegister(raw);
  if (!v.ok) return v;
  const { username, email, password, venueName } = v.data;

  const existing = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
  if (existing.error) {
    Sentry.captureException(existing.error);
    return { ok: false, error: "generic" };
  }
  if (existing.data) return { ok: false, error: "usernameTaken", field: "username" };

  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) {
    const e = created.error;
    if (e && (e.code === "email_exists" || e.code === "user_already_exists")) {
      return { ok: false, error: "emailTaken", field: "email" };
    }
    Sentry.captureException(e ?? new Error("registerOwner: createUser returned no user"));
    return { ok: false, error: "generic" };
  }
  const userId = created.data.user.id;

  const rollback = async (venueId?: string) => {
    try {
      if (venueId) await admin.from("venues").delete().eq("id", venueId);
      await admin.auth.admin.deleteUser(userId);
    } catch (e) {
      // najbolji pokušaj čišćenja; neuspjeh se prijavljuje jer ostavlja siroče
      Sentry.captureException(e);
    }
  };

  const venue = await admin.from("venues").insert({ name: venueName, status: "pending" }).select("id").single();
  if (venue.error || !venue.data) {
    Sentry.captureException(venue.error ?? new Error("registerOwner: venue insert returned no row"));
    await rollback();
    return { ok: false, error: "generic" };
  }
  const venueId = venue.data.id as string;

  const profile = await admin
    .from("profiles")
    .insert({ id: userId, role: "owner", username, venue_id: venueId, display_name: username });
  if (profile.error) {
    await rollback(venueId);
    if (profile.error.code === "23505") return { ok: false, error: "usernameTaken", field: "username" };
    Sentry.captureException(profile.error);
    return { ok: false, error: "generic" };
  }
  return { ok: true, data: { userId, venueId } };
}
