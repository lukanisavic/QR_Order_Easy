// F163: PRIJAVLJUJE (ne briše) zaostale test lokale i korisnike starije od 1 h u živoj bazi.
// Upotreba: node scripts/report-stale-test-data.mjs [minuta=60]
// Čita ključeve iz .env; vrijednosti ključeva se nikad ne ispisuju.
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Nedostaju NEXT_PUBLIC_SUPABASE_URL ili SUPABASE_SECRET_KEY.");
  process.exit(2);
}
const minutes = Number(process.argv[2] ?? 60);
const cutoff = Date.now() - minutes * 60_000;
const TEST_NAME = /^(test|f\d{3}|o1\.|ime |pr |kat )/i;
const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

const { data: venues, error } = await admin.from("venues").select("id,name,created_at").limit(2000);
if (error) {
  console.error("Čitanje lokala nije uspjelo:", error.message);
  process.exit(2);
}
const staleVenues = (venues ?? []).filter((v) => TEST_NAME.test(v.name) && Date.parse(v.created_at) < cutoff);
const staleUsers = [];
for (let page = 1; page <= 50; page++) {
  const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 });
  const users = data?.users ?? [];
  for (const u of users) {
    const local = (u.email ?? "").split("@")[0];
    if (TEST_NAME.test(local) && Date.parse(u.created_at) < cutoff) staleUsers.push(u);
  }
  if (users.length < 200) break;
}
console.log(`Zaostali test lokali stariji od ${minutes} min: ${staleVenues.length}`);
for (const v of staleVenues) console.log(`  venue ${v.id} ${v.created_at}`);
console.log(`Zaostali test korisnici stariji od ${minutes} min: ${staleUsers.length}`);
for (const u of staleUsers) console.log(`  user ${u.id} ${u.created_at}`);
