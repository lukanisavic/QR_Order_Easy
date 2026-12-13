"use server";

import * as Sentry from "@sentry/nextjs";
import { redirect } from "next/navigation";
import { login, type LoginResult } from "@/lib/auth/login";
import { clearFailures, isThrottled, recordFailure } from "@/lib/auth/login-throttle";
import { createAdminClient } from "@/lib/supabase/admin";
import { afterLoginPath } from "@/lib/auth/roles";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";

export async function loginAction(_prev: LoginResult | null, formData: FormData): Promise<LoginResult> {
  const raw = { identifier: String(formData.get("identifier") ?? ""), password: String(formData.get("password") ?? "") };
  let result: LoginResult;
  let target = "/prijava";
  try {
    if (isThrottled(raw.identifier)) return { ok: false, error: "tooManyAttempts" };
    const supabase = await createClient();
    result = await login(createAdminClient(), (c) => supabase.auth.signInWithPassword(c), raw, formData.get("next"));
    if (result.ok) clearFailures(raw.identifier);
    else if (result.error === "invalidCredentials") recordFailure(raw.identifier);
    if (result.ok) target = afterLoginPath(await getVenueAccess(supabase), result.data.next);
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
  if (result.ok) redirect(target);
  return result;
}
