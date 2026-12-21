import * as Sentry from "@sentry/nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { registerSchema } from "./register-schema";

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
export const STAFF_EMAIL_DOMAIN = "staff.qr-order-easy.invalid";
export const staffEmail = (username: string) => `${username}@${STAFF_EMAIL_DOMAIN}`;

const USERNAME_CONSTRAINT = "profiles_username_key";
const isUsernameConflict = (e: { message?: string; details?: string | null }) => `${e.message ?? ""} ${e.details ?? ""}`.includes(USERNAME_CONSTRAINT);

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

  const created = await admin.auth.admin.createUser({ email: staffEmail(username), password, email_confirm: true });
  if (created.error || !created.data.user) {
    const e = created.error;
    if (e && (e.code === "email_exists" || e.code === "user_already_exists")) return { ok: false, error: "usernameTaken", field: "username" };
    Sentry.captureException(e ?? new Error("createStaff: createUser returned no user"));
    return { ok: false, error: "generic" };
  }
  const userId = created.data.user.id;

  const profile = await admin.from("profiles").insert({ id: userId, role: "staff", username, venue_id: actor.venueId, display_name: username });
  if (profile.error) {
    try {
      const r = await admin.auth.admin.deleteUser(userId);
      if (r.error) Sentry.captureException(r.error);
    } catch (e) {
      Sentry.captureException(e);
    }
    if (profile.error.code === "23505" && isUsernameConflict(profile.error)) return { ok: false, error: "usernameTaken", field: "username" };
    Sentry.captureException(profile.error);
    return { ok: false, error: "generic" };
  }
  return { ok: true, data: { userId } };
}

export type StaffManageErrorKey = "passwordShort" | "passwordLong" | "notFound" | "forbidden" | "generic";
export type StaffManageResult = { ok: true } | { ok: false; error: StaffManageErrorKey; field?: "password" };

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
