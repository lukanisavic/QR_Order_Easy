import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { isAuthOutage, reportFailure } from "@/lib/report-failure";
import { isPasswordTooLong } from "./password";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdminClient = SupabaseClient<any, "public", any>;

export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1),
});

export type LoginResult = { ok: true; data: { next: string } } | { ok: false; error: "invalidCredentials" | "passwordLong" | "tooManyAttempts" | "generic" };

export const DEFAULT_AFTER_LOGIN = "/panel";

/** Dozvoljava samo relativne putanje istog porijekla (bez open redirecta). */
export function safeNext(next: unknown): string {
  if (typeof next !== "string") return DEFAULT_AFTER_LOGIN;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return DEFAULT_AFTER_LOGIN;
  if (/[\u0000-\u001f]/.test(next)) return DEFAULT_AFTER_LOGIN;
  return next;
}

/** Sadrži @ -> email; inače korisničko ime -> email preko admin klijenta. null ako ne postoji. */
export async function resolveLoginEmail(admin: AdminClient, identifier: string): Promise<string | null> {
  const id = identifier.trim();
  if (id.includes("@")) return id.toLowerCase();
  const prof = await admin.from("profiles").select("id").eq("username", id.toLowerCase()).maybeSingle();
  if (prof.error) throw prof.error;
  if (!prof.data) return null;
  const u = await admin.auth.admin.getUserById(prof.data.id as string);
  if (u.error) throw u.error;
  return u.data.user?.email ?? null;
}

type SignIn = (c: { email: string; password: string }) => Promise<{ error: { status?: number; code?: string } | null }>;

/** Fiksna adresa koja ne postoji: nepoznato korisničko ime prolazi kroz isti tok signIn-a i vraća istu opštu grešku (vremenski odnos nije identičan; vidi AS-032). */
export const DUMMY_LOGIN_EMAIL = "no-such-user@login.qr-order-easy.invalid";

/** Ista opšta greška za svaki neuspjeh prijave (nepoznat korisnik, pogrešna lozinka, neispravan unos). */
export async function login(admin: AdminClient, signIn: SignIn, raw: unknown, next?: unknown): Promise<LoginResult> {
  const p = loginSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: "invalidCredentials" };
  if (isPasswordTooLong(p.data.password)) return { ok: false, error: "passwordLong" };
  const email = (await resolveLoginEmail(admin, p.data.identifier)) ?? DUMMY_LOGIN_EMAIL;
  let error: { status?: number; code?: string } | null;
  try {
    ({ error } = await signIn({ email, password: p.data.password }));
  } catch (e) {
    reportFailure("login: sign-in threw", e);
    return { ok: false, error: "generic" };
  }
  if (error) {
    if (error.status === 429 || error.code === "over_request_rate_limit") return { ok: false, error: "tooManyAttempts" };
    if (isAuthOutage(error)) {
      reportFailure("login: auth unavailable", error);
      return { ok: false, error: "generic" };
    }
    return { ok: false, error: "invalidCredentials" };
  }
  return { ok: true, data: { next: safeNext(next) } };
}
