"use server";
import * as Sentry from "@sentry/nextjs";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Zajednička odjava za sve panele: briše sesiju i vodi na prijavu. */
export async function logout() {
  const supabase = await createClient();
  // Neuspjela globalna odjava (auth server nedostupan) ne briše kolačiće, pa se tada odjavljuje bar ovaj uređaj.
  let failure: unknown;
  try {
    failure = (await supabase.auth.signOut())?.error;
  } catch (e) {
    failure = e;
  }
  if (failure) {
    Sentry.captureException(failure);
    try {
      // scope "local" briše sesiju prije mrežnog poziva, pa ne zavisi od dostupnosti servera.
      await supabase.auth.signOut({ scope: "local" });
    } catch (e) {
      Sentry.captureException(e);
    }
  }
  redirect("/prijava");
}
