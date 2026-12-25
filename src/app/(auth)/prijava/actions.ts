"use server";

import * as Sentry from "@sentry/nextjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clientIp } from "@/lib/auth/client-ip";
import { login, type LoginResult } from "@/lib/auth/login";
import { LOGIN_RULE, clearAttempts, hitThrottle, normalizeKey } from "@/lib/auth/login-throttle";
import { createAdminClient } from "@/lib/supabase/admin";
import { afterLoginPath } from "@/lib/auth/roles";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";

// Skladište ograničenja je best-effort: ako padne, prijava i dalje radi (fail-open) uz izvještaj u Sentry.
async function guard<T>(fn: () => Promise<T>): Promise<T | undefined> {
  try {
    return await fn();
  } catch (e) {
    Sentry.captureException(e);
    return undefined;
  }
}

export async function loginAction(_prev: LoginResult | null, formData: FormData): Promise<LoginResult> {
  const raw = { identifier: String(formData.get("identifier") ?? ""), password: String(formData.get("password") ?? "") };
  let result: LoginResult;
  let target = "/prijava";
  try {
    const admin = createAdminClient();
    const ip = clientIp(await headers());
    // AS-032: ključ je ono što je korisnik ukucao, bez prevođenja u email. Zajednički brojač za korisničko ime i email
    // otkrivao bi da pripadaju istom nalogu (blokada jednog blokirala bi i drugi). Brojač po IP-u i dalje ograničava zbir.
    const key = normalizeKey(raw.identifier);
    // Atomski: provjera i upis pokušaja u jednom koraku (paralelni zahtjevi ne prelaze limit).
    if ((await guard(() => hitThrottle(admin, LOGIN_RULE, key, ip))) === true) {
      return { ok: false, error: "tooManyAttempts" };
    }
    const supabase = await createClient();
    result = await login(admin, (c) => supabase.auth.signInWithPassword(c), raw, formData.get("next"));
    if (result.ok) await guard(() => clearAttempts(admin, LOGIN_RULE, key, ip));
    if (result.ok) target = afterLoginPath(await getVenueAccess(supabase), result.data.next);
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
  if (result.ok) redirect(target);
  return result;
}
