"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Zajednička odjava za sve panele: briše sesiju i vodi na prijavu. */
export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/prijava");
}
