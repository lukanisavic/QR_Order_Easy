import * as Sentry from "@sentry/nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rollbackAuthUser } from "./staff";
import { validateRegister, type RegisterResult } from "./register-schema";
import { reportFailure } from "@/lib/report-failure";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdminClient = SupabaseClient<any, "public", any>;

const USERNAME_CONSTRAINT = "profiles_username_key";
function isUsernameConflict(e: { message?: string; details?: string | null }): boolean {
  return `${e.message ?? ""} ${e.details ?? ""}`.includes(USERNAME_CONSTRAINT);
}

/**
 * Kreira vlasnika: auth korisnik (email potvrđen, bez slanja mejlova) + lokal (pending) + profil (owner).
 * Prima admin klijenta (zaobilazi RLS). Ako bilo koji korak padne, sve kreirano se briše (bez siročadi).
 */
export async function registerOwner(
  admin: AdminClient,
  raw: unknown,
  /** Samo za superadmina (F024): lokal se odmah kreira kao odobren (trial) sa datumom kraja probe. */
  opts?: { approvedTrialEndsAt: string },
): Promise<RegisterResult> {
  const v = validateRegister(raw);
  if (!v.ok) return v;
  const { username, email, password, venueName } = v.data;

  const existing = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
  if (existing.error) {
    Sentry.captureException(existing.error);
    return { ok: false, error: "generic" };
  }
  if (existing.data) return { ok: false, error: "usernameTaken", field: "username" };

  let created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const isDup = (e: { code?: string } | null) => !!e && (e.code === "email_exists" || e.code === "user_already_exists");
  if (isDup(created.error)) {
    // F190: email je zauzet samo ako postoji profil; nalog bez profila (stariji od minuta) je "siroče" od prekinute registracije.
    const orphan = await admin.rpc("orphan_owner_auth_user_id", { p_email: email });
    const orphanId = typeof orphan.data === "string" ? orphan.data : null;
    // F226: kvar provjere ili brisanja nije „email je zauzet“
    if (orphan.error) {
      reportFailure("registration: orphan lookup failed", orphan.error);
      return { ok: false, error: "generic" };
    }
    if (!orphanId) return { ok: false, error: "emailTaken", field: "email" };
    if (!(await rollbackAuthUser(admin, orphanId))) return { ok: false, error: "generic" }; // prijavljeno u rollbackAuthUser
    created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (isDup(created.error)) return { ok: false, error: "emailTaken", field: "email" };
  }
  if (created.error || !created.data.user) {
    Sentry.captureException(created.error ?? new Error("registerOwner: createUser returned no user"));
    return { ok: false, error: "generic" };
  }
  const userId = created.data.user.id;

  // Svaki korak čišćenja prijavljuje i vraćenu { error } i bačen izuzetak (siroče = nalog/lokal bez vlasnika).
  const rollback = async (venueId?: string) => {
    if (venueId) {
      try {
        const r = await admin.from("venues").delete().eq("id", venueId);
        if (r.error) Sentry.captureException(r.error);
      } catch (e) {
        Sentry.captureException(e);
      }
    }
    // F124: isto kao createStaff (F172): ponovni pokušaji brisanja naloga; ako ni tada ne uspije, Sentry sa orphanAuthUserId.
    await rollbackAuthUser(admin, userId);
  };

  const venue = await admin.from("venues").insert(opts ? { name: venueName, status: "trial", trial_ends_at: opts.approvedTrialEndsAt } : { name: venueName, status: "pending" }).select("id").single();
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
    // Samo kršenje jedinstvenog indeksa korisničkog imena je "usernameTaken"; ostalo je generic + Sentry.
    if (profile.error.code === "23505" && isUsernameConflict(profile.error)) return { ok: false, error: "usernameTaken", field: "username" };
    Sentry.captureException(profile.error);
    return { ok: false, error: "generic" };
  }
  return { ok: true, data: { userId, venueId } };
}
