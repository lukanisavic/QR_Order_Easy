import * as Sentry from "@sentry/nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { registerSchema, STAFF_EMAIL_DOMAIN } from "./register-schema";
import { reportFailure } from "@/lib/report-failure";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdminClient = SupabaseClient<any, "public", any>;

/** Ista pravila korisničkog imena i lozinke kao kod registracije vlasnika (dijeljena šema forme i servera). */
export const staffSchema = z.object({
  username: registerSchema.shape.username,
  password: registerSchema.shape.password,
});

export const staffFields = ["username", "password"] as const;
export type StaffField = (typeof staffFields)[number];
export type StaffErrorKey = "usernameInvalid" | "passwordShort" | "passwordLong" | "usernameTaken" | "forbidden" | "generic";
export type StaffResult = { ok: true; data: { userId: string } } | { ok: false; error: StaffErrorKey; field?: StaffField };

/** Zaposleni nema pravi email: interna adresa izvedena iz imena (domena .invalid ne prima poštu). */
export { STAFF_EMAIL_DOMAIN };
export const staffEmail = (username: string) => `${username}@${STAFF_EMAIL_DOMAIN}`;

const ROLLBACK_ATTEMPTS = 3;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Briše auth nalog (uz ponovne pokušaje). Ako ni tada ne uspije, nalog ostaje bez profila ("siroče"):
 * prijavljuje se u Sentry sa ID-jem, a sljedeći pokušaj istog imena ga sam briše (vidi createStaff).
 */
export async function rollbackAuthUser(admin: AdminClient, userId: string): Promise<boolean> {
  let last: unknown = null;
  for (let i = 1; i <= ROLLBACK_ATTEMPTS; i++) {
    try {
      const r = await admin.auth.admin.deleteUser(userId);
      if (!r.error) return true;
      last = r.error;
    } catch (e) {
      last = e;
    }
    if (i < ROLLBACK_ATTEMPTS) await sleep(150 * i);
  }
  Sentry.captureException(last, { extra: { orphanAuthUserId: userId } });
  return false;
}

const KNOWN: StaffErrorKey[] = ["usernameInvalid", "passwordShort", "passwordLong"];

/** Validira sirovi unos; vraća prvi problem uz polje. */
export function validateStaff(raw: unknown): { ok: true; data: z.infer<typeof staffSchema> } | { ok: false; error: StaffErrorKey; field: StaffField } {
  const p = staffSchema.safeParse(raw);
  if (p.success) return { ok: true, data: p.data };
  const issue = p.error.issues[0];
  const field: StaffField = issue.path[0] === "password" ? "password" : "username";
  const error = KNOWN.includes(issue.message as StaffErrorKey) ? (issue.message as StaffErrorKey) : field === "password" ? "passwordShort" : "usernameInvalid";
  return { ok: false, error, field };
}

/**
 * Vlasnik dodaje zaposlenog: auth korisnik (interna adresa, potvrđena) + profil (staff, lokal vlasnika).
 * `actor` je lokal prijavljenog vlasnika (null = nije vlasnik). Prima admin klijenta; ako profil padne, nalog se briše.
 */
export async function createStaff(admin: AdminClient, actor: { venueId: string } | null, raw: unknown): Promise<StaffResult> {
  if (!actor) return { ok: false, error: "forbidden" };
  const v = validateStaff(raw);
  if (!v.ok) return v;
  const { username, password } = v.data;

  const existing = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
  if (existing.error) {
    Sentry.captureException(existing.error);
    return { ok: false, error: "generic" };
  }
  if (existing.data) return { ok: false, error: "usernameTaken", field: "username" };

  const email = staffEmail(username);
  let created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error && (created.error.code === "email_exists" || created.error.code === "user_already_exists")) {
    // Ime je zauzeto samo ako postoji profil; nalog bez profila (stariji od minuta) je "siroče" od prekinutog dodavanja.
    const orphan = await admin.rpc("orphan_auth_user_id", { p_email: email });
    const orphanId = typeof orphan.data === "string" ? orphan.data : null;
    // F226: kvar provjere ili brisanja nije „ime je zauzeto“
    if (orphan.error) {
      reportFailure("staff: orphan lookup failed", orphan.error);
      return { ok: false, error: "generic" };
    }
    if (!orphanId) return { ok: false, error: "usernameTaken", field: "username" };
    if (!(await rollbackAuthUser(admin, orphanId))) return { ok: false, error: "generic" }; // prijavljeno u rollbackAuthUser
    created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error && (created.error.code === "email_exists" || created.error.code === "user_already_exists")) {
      return { ok: false, error: "usernameTaken", field: "username" };
    }
  }
  if (created.error || !created.data.user) {
    Sentry.captureException(created.error ?? new Error("createStaff: createUser returned no user"));
    return { ok: false, error: "generic" };
  }
  const userId = created.data.user.id;

  const profile = await admin.from("profiles").insert({ id: userId, role: "staff", username, venue_id: actor.venueId, display_name: username });
  if (profile.error) {
    await rollbackAuthUser(admin, userId);
    if (profile.error.code === "23505") {
      // Ne oslanjamo se na ime ograničenja: ako je profil s tim imenom sada u bazi, ime je zauzeto.
      const now = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
      if (!now.error && now.data) return { ok: false, error: "usernameTaken", field: "username" };
    }
    Sentry.captureException(profile.error);
    return { ok: false, error: "generic" };
  }
  return { ok: true, data: { userId } };
}

export type StaffManageErrorKey = "passwordShort" | "passwordLong" | "notFound" | "forbidden" | "generic";
/** `warning`: lozinka je promijenjena, ali odjava sa uređaja nije uspjela ni nakon ponovnog pokušaja (F177/AS-146). */
export type StaffManageResult = { ok: true; warning?: "sessionsNotRevoked" } | { ok: false; error: StaffManageErrorKey; field?: "password" };

/** Nova lozinka: ista pravila kao pri dodavanju (dijeljena šema). */
export const staffPasswordSchema = staffSchema.shape.password;

/** Cilj mora biti zaposleni (role staff) ISTOG lokala kao pozivalac; inače "notFound" (ne otkriva tuđe naloge). */
async function ownStaffOrError(admin: AdminClient, actor: { venueId: string } | null, staffId: unknown): Promise<{ ok: true; id: string } | { ok: false; error: StaffManageErrorKey }> {
  if (!actor) return { ok: false, error: "forbidden" };
  if (typeof staffId !== "string" || !z.string().uuid().safeParse(staffId).success) return { ok: false, error: "notFound" };
  const r = await admin.from("profiles").select("id, role, venue_id").eq("id", staffId).maybeSingle();
  if (r.error) {
    Sentry.captureException(r.error);
    return { ok: false, error: "generic" };
  }
  if (!r.data || r.data.role !== "staff" || r.data.venue_id !== actor.venueId) return { ok: false, error: "notFound" };
  return { ok: true, id: r.data.id };
}

/** Vlasnik postavlja novu lozinku zaposlenom svog lokala. */
export async function setStaffPassword(admin: AdminClient, actor: { venueId: string } | null, staffId: unknown, password: unknown): Promise<StaffManageResult> {
  if (!actor) return { ok: false, error: "forbidden" };
  const p = staffPasswordSchema.safeParse(password);
  if (!p.success) {
    const m = p.error.issues[0]?.message;
    return { ok: false, error: m === "passwordLong" ? "passwordLong" : "passwordShort", field: "password" };
  }
  const t = await ownStaffOrError(admin, actor, staffId);
  if (!t.ok) return t;
  const u = await admin.auth.admin.updateUserById(t.id, { password: p.data });
  if (u.error) {
    Sentry.captureException(u.error);
    return { ok: false, error: "generic" };
  }
  // Nova lozinka odjavljuje zaposlenog sa svih uređaja (refresh tokeni se brišu; već izdat access token važi
  // najviše do isteka JWT-a, zadano 1 sat, pa se to podešavanje ne produžuje). Lozinka je već promijenjena i to se
  // ne može poništiti, pa neuspjeh odjave ne vraća grešku: jedan ponovni pokušaj, pa uspjeh s upozorenjem.
  let rev = await admin.rpc("revoke_user_sessions", { p_user_id: t.id });
  if (rev.error) rev = await admin.rpc("revoke_user_sessions", { p_user_id: t.id });
  if (rev.error) {
    Sentry.captureException(rev.error);
    return { ok: true, warning: "sessionsNotRevoked" };
  }
  return { ok: true };
}

/** Vlasnik uklanja zaposlenog svog lokala: briše se auth nalog (profil ide kaskadno, sesije prestaju). Porudžbine zadržavaju snapshot imena. */
export async function removeStaff(admin: AdminClient, actor: { venueId: string } | null, staffId: unknown): Promise<StaffManageResult> {
  const t = await ownStaffOrError(admin, actor, staffId);
  if (!t.ok) return t;
  const d = await admin.auth.admin.deleteUser(t.id);
  if (d.error) {
    Sentry.captureException(d.error);
    return { ok: false, error: "generic" };
  }
  return { ok: true };
}
