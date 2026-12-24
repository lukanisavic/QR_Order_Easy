"use server";

import * as Sentry from "@sentry/nextjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clientIp } from "@/lib/auth/client-ip";
import { REGISTER_RULE, hitThrottle } from "@/lib/auth/login-throttle";
import { registerOwner } from "@/lib/auth/register-owner";
import { validateRegister, type RegisterResult } from "@/lib/auth/register-schema";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function registerOwnerAction(_prev: RegisterResult | null, formData: FormData): Promise<RegisterResult> {
  const raw = {
    username: String(formData.get("username") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    venueName: String(formData.get("venueName") ?? ""),
  };
  let result: RegisterResult;
  try {
    // Neispravna forma se odbija prije brojanja pokušaja (greška u kucanju ne troši limit).
    const valid = validateRegister(raw);
    if (!valid.ok) return valid;
    const admin = createAdminClient();
    const ip = clientIp(await headers());
    // Registracija zaobilazi GoTrue limite (admin createUser), pa se ograničava ovdje: po IP-u i po emailu.
    // Fail-closed: ako skladište nije dostupno, registracija se ne obavlja (generic + Sentry).
    // Provjera i upis su jedan atomski korak.
    if (await hitThrottle(admin, REGISTER_RULE, valid.data.email, ip)) return { ok: false, error: "tooManyAttempts" };
    result = await registerOwner(admin, raw);
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
  if (!result.ok) return result;
  // Nalog je napravljen; ako automatska prijava ne uspije, šaljemo na /prijava sa obavještenjem (ne "generic").
  let signedIn = false;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: raw.email.trim().toLowerCase(),
      password: raw.password,
    });
    if (error) Sentry.captureException(error);
    else signedIn = true;
  } catch (e) {
    Sentry.captureException(e);
  }
  redirect(signedIn ? "/na-cekanju" : "/prijava?registered=1");
}
