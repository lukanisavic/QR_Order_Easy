"use server";

import * as Sentry from "@sentry/nextjs";
import { redirect } from "next/navigation";
import { registerOwner } from "@/lib/auth/register-owner";
import type { RegisterResult } from "@/lib/auth/register-schema";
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
    result = await registerOwner(createAdminClient(), raw);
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
