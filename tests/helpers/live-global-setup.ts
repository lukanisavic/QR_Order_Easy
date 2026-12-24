// F163: globalSetup za vitest. Postavlja oznaku pokretanja (nasljeđuju je radni procesi) i na kraju
// briše SAMO redove koje je ovo pokretanje ostavilo, čak i kad je neki test pao prije svog čišćenja.
// F164: izbor je u čistoj funkciji (scripts/test-data-rules.mjs): korisnik se briše samo ako mu e-mail počinje sa
// "test-", završava na @example.invalid ili @x.test i sadrži sufiks sa tag-om; lokal samo ako mu je vlasnik takav
// korisnik ili mu naziv počinje sa "test" i sadrži sufiks. Pravi podaci se nikad ne diraju.
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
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
    const allUsers: { id: string; email?: string }[] = [];
    for (let page = 1; page <= 20; page++) {
      const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      const users = data?.users ?? [];
      allUsers.push(...users);
      if (users.length < 200) break;
    }
    const emailById = new Map(allUsers.map((u) => [u.id, u.email ?? ""]));
    const { data: owners } = await admin.from("profiles").select("id,venue_id").eq("role", "owner").not("venue_id", "is", null);
    const ownersByVenue = new Map<string, string[]>();
    for (const o of owners ?? []) {
      const list = ownersByVenue.get(o.venue_id as string) ?? [];
      list.push(emailById.get(o.id) ?? "");
      ownersByVenue.set(o.venue_id as string, list);
    }
    const { data: venues } = await admin.from("venues").select("id,name").limit(1000);
    for (const v of selectVenues(venues ?? [], ownersByVenue, tag)) {
      for (const t of ["orders", "service_requests", "products", "tables", "categories"]) logFail(`brisanje ${t} lokala`, (await admin.from(t).delete().eq("venue_id", v.id)).error);
      logFail("brisanje lokala", (await admin.from("venues").delete().eq("id", v.id)).error);
    }
    // F081: test poruke kontakt forme (e-mail test-...@example.invalid sa sufiksom pokretanja)
    const { data: msgs } = await admin.from("contact_messages").select("id,email,name").or("email.like.test-%,email.is.null").limit(1000);
    const msgIds = (msgs ?? []).filter((m) => isTestContactMessage(m, tag)).map((m) => m.id);
    if (msgIds.length > 0) {
      const del = await admin.from("contact_messages").delete().in("id", msgIds);
      if (del.error) console.error(`[teardown] brisanje test kontakt poruka nije uspjelo: ${del.error.message}`);
    }
    for (const u of selectUsers(allUsers, tag)) logFail("brisanje test korisnika", (await admin.auth.admin.deleteUser(u.id)).error);
  } catch (e) {
    // čišćenje je rezervna mreža; ne smije oboriti pokretanje, ali se greška mora vidjeti (F168)
    console.error(`[teardown] čišćenje nije završeno: ${e instanceof Error ? e.message : String(e)}`);
  }
}
