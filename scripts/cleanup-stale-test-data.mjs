// F124: čišćenje zaostalih test podataka iz žive baze, ISTIM pravilom kao teardown (scripts/test-data-rules.mjs).
// Upotreba: node scripts/cleanup-stale-test-data.mjs [--delete] [--min=60] [--out=putanja.md]
// Bez --delete samo ispisuje (i opciono zapisuje) tačan spisak. E-mail se ispisuje samo ako je test korisnik.
import fs from "node:fs";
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
const args = process.argv.slice(2);
const doDelete = args.includes("--delete");
const minutes = Number(args.find((a) => a.startsWith("--min="))?.slice(6) ?? 60);
const out = args.find((a) => a.startsWith("--out="))?.slice(6);
const cutoff = Date.now() - minutes * 60_000;
const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

const users = [];
for (let page = 1; page <= 50; page++) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
  if (error) { console.error("listUsers:", error.message); process.exit(2); }
  const batch = data?.users ?? [];
  users.push(...batch);
  if (batch.length < 200) break;
}
const emailById = new Map(users.map((u) => [u.id, u.email ?? ""]));
const { data: owners } = await admin.from("profiles").select("id,venue_id").eq("role", "owner").not("venue_id", "is", null);
const ownersByVenue = new Map();
for (const o of owners ?? []) ownersByVenue.set(o.venue_id, [...(ownersByVenue.get(o.venue_id) ?? []), emailById.get(o.id) ?? ""]);
const { data: venues, error: ve } = await admin.from("venues").select("id,name,created_at").limit(5000);
if (ve) { console.error("venues:", ve.message); process.exit(2); }
const PROTECTED = /caffe bar demo/i;
const delVenues = (venues ?? []).filter((v) => !PROTECTED.test(v.name ?? "") && isTestVenue(v, ownersByVenue.get(v.id) ?? [], null) && Date.parse(v.created_at) < cutoff);
const delUsers = users.filter((u) => isTestUserEmail(u.email, null) && Date.parse(u.created_at) < cutoff);
const { data: msgs } = await admin.from("contact_messages").select("id,email,name,created_at").or("email.like.test-%,email.is.null").limit(5000);
const delMsgs = (msgs ?? []).filter((m) => isTestContactMessage(m, null) && Date.parse(m.created_at) < cutoff);

const lines = [`# F124 cleanup list (${doDelete ? "DELETED" : "to delete"})`, "", `Pravilo: scripts/test-data-rules.mjs, starije od ${minutes} min.`, "", "## venues (id | name | created_at | test owners)"];
for (const v of delVenues) {
  const own = (ownersByVenue.get(v.id) ?? []).filter((e) => isTestUserEmail(e, null));
  lines.push(`- ${v.id} | ${v.name} | ${v.created_at} | ${own.length ? own.join(", ") : "-"}`);
}
lines.push("", "## auth users (id | email | created_at)");
for (const u of delUsers) lines.push(`- ${u.id} | ${u.email} | ${u.created_at}`);
lines.push("", "## contact_messages (id | created_at)");
for (const m of delMsgs) lines.push(`- ${m.id} | ${m.created_at}`);
lines.push("", `Ukupno: ${delVenues.length} lokala, ${delUsers.length} korisnika, ${delMsgs.length} kontakt poruka.`);

if (doDelete) {
  let fail = 0;
  for (const v of delVenues) {
    for (const t of ["orders", "service_requests", "products", "tables", "categories"]) {
      const r = await admin.from(t).delete().eq("venue_id", v.id);
      if (r.error) { fail++; console.error(`${t} ${v.id}: ${r.error.message}`); }
    }
    const r = await admin.from("venues").delete().eq("id", v.id);
    if (r.error) { fail++; console.error(`venue ${v.id}: ${r.error.message}`); }
  }
  if (delMsgs.length) {
    const r = await admin.from("contact_messages").delete().in("id", delMsgs.map((m) => m.id));
    if (r.error) { fail++; console.error(`contact_messages: ${r.error.message}`); }
  }
  for (const u of delUsers) {
    const r = await admin.auth.admin.deleteUser(u.id);
    if (r.error) { fail++; console.error(`user ${u.id}: ${r.error.message}`); }
  }
  lines.push(`Brisanje završeno, grešaka: ${fail}.`);
}
const text = lines.join("\n") + "\n";
if (out) fs.writeFileSync(out, text);
console.log(text);
