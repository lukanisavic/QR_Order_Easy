// F163: globalSetup za vitest. Postavlja oznaku pokretanja (nasljeđuju je radni procesi) i na kraju
// briše SAMO redove koje je ovo pokretanje ostavilo (imena/e-mailovi sa oznakom), čak i kad je neki
// test pao prije svog čišćenja. Tuđi i stariji ostaci se ne diraju (to radi scripts/report-stale-test-data.mjs samo prijavom).
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

const TAG_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export function setup() {
  process.env.TEST_RUN_TAG = Array.from({ length: 3 }, () => TAG_ALPHABET[Math.floor(Math.random() * 36)]).join("");
}

export async function teardown() {
  nextEnv.loadEnvConfig(process.cwd());
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const tag = process.env.TEST_RUN_TAG;
  if (!url || !secret || !tag) return;
  try {
    const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    // sufiks je "<vrijeme base36 (7-8 znakova)><tag><2 znaka>": prepoznaje se po tag-u iza vremena
    const re = new RegExp(`[a-z0-9]{7,9}${tag}[a-z0-9]{2}(?![a-z0-9])`);
    const { data: venues } = await admin.from("venues").select("id,name").limit(1000);
    for (const v of venues ?? []) {
      if (!re.test(v.name)) continue;
      for (const t of ["orders", "service_requests", "products", "tables", "categories"]) await admin.from(t).delete().eq("venue_id", v.id);
      await admin.from("venues").delete().eq("id", v.id);
    }
    for (let page = 1; page <= 20; page++) {
      const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      const users = data?.users ?? [];
      for (const u of users) if (u.email && re.test(u.email)) await admin.auth.admin.deleteUser(u.id);
      if (users.length < 200) break;
    }
  } catch {
    // čišćenje je rezervna mreža; ne smije oboriti pokretanje
  }
}
