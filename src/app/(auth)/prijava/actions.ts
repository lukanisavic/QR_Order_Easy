"use server";

import * as Sentry from "@sentry/nextjs";
import { redirect } from "next/navigation";
import { login, type LoginResult } from "@/lib/auth/login";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function loginAction(_prev: LoginResult | null, formData: FormData): Promise<LoginResult> {
  const raw = { identifier: String(formData.get("identifier") ?? ""), password: String(formData.get("password") ?? "") };
  let result: LoginResult;
  try {
    const supabase = await createClient();
    result = await login(createAdminClient(), (c) => supabase.auth.signInWithPassword(c), raw, formData.get("next"));
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
  if (result.ok) redirect(result.data.next);
  return result;
}
