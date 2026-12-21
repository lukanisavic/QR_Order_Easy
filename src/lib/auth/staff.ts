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
