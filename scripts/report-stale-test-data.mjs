// F163: PRIJAVLJUJE (ne briše) zaostale test lokale i korisnike starije od 1 h u živoj bazi.
// Upotreba: node scripts/report-stale-test-data.mjs [minuta=60]
// Čita ključeve iz .env; vrijednosti ključeva se nikad ne ispisuju.
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { planCleanup, readSnapshot } from "./cleanup-core.mjs";
import { isProtectedVenue, looksLikeTestVenueName } from "./test-data-rules.mjs";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Nedostaju NEXT_PUBLIC_SUPABASE_URL ili SUPABASE_SECRET_KEY.");
  process.exit(2);
}
const minutes = Number(process.argv[2] ?? 60);
const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

let snap;
try {
  snap = await readSnapshot(admin); // F195: svaka greška čitanja je glasna, nikad "0 zaostalih"
} catch (e) {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(2);
}
// Isto pravilo kao skripta za čišćenje bez oznake pokretanja: test lokali samo po e-mailu vlasnika.
const stale = planCleanup(snap, { tag: null, venueIds: null, minutes });
console.log(`Zaostali test lokali stariji od ${minutes} min: ${stale.venues.length}`);
for (const v of stale.venues) console.log(`  venue ${v.id} ${v.created_at}`);
// Samo po nazivu liče na test: ne brišu se automatski; po potrebi ručno preko --venues=<id>.
const listed = new Set(stale.venues.map((v) => v.id));
const byName = snap.venues.filter(
  (v) => !listed.has(v.id) && !isProtectedVenue(v) && looksLikeTestVenueName(v.name) && Date.parse(v.created_at) < Date.now() - minutes * 60_000,
);
console.log(`Lokali koji samo po nazivu liče na test: ${byName.length}`);
for (const v of byName) console.log(`  venue ${v.id} ${v.created_at}`);
console.log(`Zaostali test korisnici stariji od ${minutes} min: ${stale.users.length}`);
for (const u of stale.users) console.log(`  user ${u.id} ${u.created_at}`);
console.log(`Zaostale test kontakt poruke starije od ${minutes} min: ${stale.messages.length}`);
for (const m of stale.messages) console.log(`  contact_message ${m.id} ${m.created_at}`);
