// F163: PRIJAVLJUJE (ne briše) zaostale test lokale i korisnike starije od 1 h u živoj bazi.
// Upotreba: node scripts/report-stale-test-data.mjs [minuta=60]
// Čita ključeve iz .env; vrijednosti ključeva se nikad ne ispisuju.
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { isTestContactMessage, isTestUserEmail, isTestVenue } from "./test-data-rules.mjs";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Nedostaju NEXT_PUBLIC_SUPABASE_URL ili SUPABASE_SECRET_KEY.");
  process.exit(2);
}
const minutes = Number(process.argv[2] ?? 60);
const cutoff = Date.now() - minutes * 60_000;
const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

// Isto pravilo kao teardown (scripts/test-data-rules.mjs), bez provjere tag-a pokretanja: samo test- korisnici i test lokali.
const users = [];
for (let page = 1; page <= 50; page++) {
  const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 });
  const batch = data?.users ?? [];
  users.push(...batch);
  if (batch.length < 200) break;
}
const emailById = new Map(users.map((u) => [u.id, u.email ?? ""]));
const { data: owners } = await admin.from("profiles").select("id,venue_id").eq("role", "owner").not("venue_id", "is", null);
const ownersByVenue = new Map();
for (const o of owners ?? []) ownersByVenue.set(o.venue_id, [...(ownersByVenue.get(o.venue_id) ?? []), emailById.get(o.id) ?? ""]);
const { data: venues, error } = await admin.from("venues").select("id,name,created_at").limit(2000);
if (error) {
  console.error("Čitanje lokala nije uspjelo:", error.message);
  process.exit(2);
}
const staleVenues = (venues ?? []).filter((v) => isTestVenue(v, ownersByVenue.get(v.id) ?? [], null) && Date.parse(v.created_at) < cutoff);
const staleUsers = users.filter((u) => isTestUserEmail(u.email, null) && Date.parse(u.created_at) < cutoff);
console.log(`Zaostali test lokali stariji od ${minutes} min: ${staleVenues.length}`);
for (const v of staleVenues) console.log(`  venue ${v.id} ${v.created_at}`);
console.log(`Zaostali test korisnici stariji od ${minutes} min: ${staleUsers.length}`);
for (const u of staleUsers) console.log(`  user ${u.id} ${u.created_at}`);
const { data: msgs } = await admin.from("contact_messages").select("id,email,name,created_at").or("email.like.test-%,email.is.null").limit(2000);
const staleMsgs = (msgs ?? []).filter((m) => isTestContactMessage(m, null) && Date.parse(m.created_at) < cutoff);
console.log(`Zaostale test kontakt poruke starije od ${minutes} min: ${staleMsgs.length}`);
for (const m of staleMsgs) console.log(`  contact_message ${m.id} ${m.created_at}`);
