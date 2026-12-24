// F163: globalSetup za vitest. Postavlja oznaku pokretanja (nasljeđuju je radni procesi) i na kraju
// briše SAMO redove koje je ovo pokretanje ostavilo, čak i kad je neki test pao prije svog čišćenja.
// F164: izbor je u čistoj funkciji (scripts/test-data-rules.mjs): korisnik se briše samo ako mu e-mail počinje sa
// "test-", završava na @example.invalid ili @x.test i sadrži sufiks sa tag-om; lokal samo ako nema pravog vlasnika, a vlasnik mu je takav
// korisnik ili mu naziv počinje sa "test" i sadrži sufiks. Pravi podaci se nikad ne diraju.
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { readSnapshot } from "../../scripts/cleanup-core.mjs";
import { isTestContactMessage, selectUsers, selectVenues } from "../../scripts/test-data-rules.mjs";

const TAG_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export function setup() {
  process.env.TEST_RUN_TAG = Array.from({ length: 3 }, () => TAG_ALPHABET[Math.floor(Math.random() * 36)]).join("");
}

function logFail(what: string, error: { message: string } | null | undefined) {
  if (error) console.error(`[teardown] ${what} nije uspjelo: ${error.message}`);
}

export async function teardown() {
  nextEnv.loadEnvConfig(process.cwd());
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const tag = process.env.TEST_RUN_TAG;
  if (!url || !secret || !tag) return;
  try {
    const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    // F195: ista čitanja kao skripta za čišćenje; greška čitanja (npr. profiles) prekida prije ikakvog brisanja.
    const snap = await readSnapshot(admin);
    for (const v of selectVenues(snap.venues, snap.ownersByVenue, tag)) {
      logFail("brisanje lokala", (await admin.rpc("cleanup_delete_venue", { p_venue_id: v.id })).error);
    }
    // F081: test poruke kontakt forme (e-mail test-...@example.invalid sa sufiksom pokretanja)
    const msgIds = snap.messages.filter((m) => isTestContactMessage(m, tag)).map((m) => m.id);
    if (msgIds.length > 0) {
      const del = await admin.from("contact_messages").delete().in("id", msgIds);
      if (del.error) console.error(`[teardown] brisanje test kontakt poruka nije uspjelo: ${del.error.message}`);
    }
    for (const u of selectUsers(snap.users, tag)) logFail("brisanje test korisnika", (await admin.auth.admin.deleteUser(u.id)).error);
  } catch (e) {
    // čišćenje je rezervna mreža; ne smije oboriti pokretanje, ali se greška mora vidjeti (F168)
    console.error(`[teardown] čišćenje nije završeno: ${e instanceof Error ? e.message : String(e)}`);
  }
}
