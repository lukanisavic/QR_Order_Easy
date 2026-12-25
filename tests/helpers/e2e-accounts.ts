// F208: privremeni e2e nalozi (lokalna pokretanja idu na produkciju). Lozinka je nasumična po pokretanju, a neuspjelo
// čišćenje se vidi: privremeni superadmin ne smije tiho ostati u bazi.
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Nova nasumična lozinka; nigdje se ne ispisuje niti čuva. */
export const randomPassword = (): string => `Pw-${randomBytes(18).toString("base64url")}-a1`;

type Outcome = PromiseLike<{ error: { message: string } | null }>;

/**
 * Briše profile, naloge i lokale po id-u. Greška jednog koraka ne zaustavlja ostale; vraća spisak neuspjelih
 * koraka (prazan = sve obrisano). Pozivalac ga mora provjeriti (expect.soft(...).toEqual([])).
 */
export async function cleanupAccounts(admin: SupabaseClient, ids: { userIds: string[]; venueIds: string[] }): Promise<string[]> {
  const failures: string[] = [];
  const step = async (what: string, run: () => Outcome) => {
    try {
      const { error } = await run();
      if (error) failures.push(`${what}: ${error.message}`);
    } catch (e) {
      failures.push(`${what}: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  for (const id of ids.userIds) await step(`profile ${id}`, () => admin.from("profiles").delete().eq("id", id));
  for (const id of ids.userIds) await step(`user ${id}`, () => admin.auth.admin.deleteUser(id));
  for (const id of ids.venueIds) await step(`venue ${id}`, () => admin.from("venues").delete().eq("id", id));
  return failures;
}
