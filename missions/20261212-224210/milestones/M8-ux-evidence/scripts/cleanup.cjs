const ROOT = "C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy";
const { createRequire } = require("node:module");
const req = createRequire(ROOT + "/package.json");
req("@next/env").loadEnvConfig(ROOT);
const { createClient } = req("@supabase/supabase-js");
const fs = require("node:fs");
const EV = ROOT + "/missions/20261212-224210/milestones/M8-ux-evidence";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ids = JSON.parse(fs.readFileSync(`${EV}/test-data-ids.json`, "utf8"));
async function sql(q) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${process.env.SUPABASE_PROJECT_REF}/database/query`, { method: "POST", headers: { Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: q }) });
  const t = await r.text(); if (!r.ok) throw new Error(`sql ${r.status}: ${t.slice(0, 200)}`); return JSON.parse(t);
}
(async () => {
  const log = { deleted: {}, left: {}, errors: [] };
  // throttle rows created by this run (keys are the test emails, lowercased)
  log.throttleRowsBefore = await sql("select scope, count(*)::int as n from private.auth_attempts where key like 'test-ux-m8-%' group by scope");
  const del = await sql("with d as (delete from private.auth_attempts where key like 'test-ux-m8-%' and key like '%@example.invalid' returning 1) select count(*)::int as n from d");
  log.deleted.throttleRows = del[0].n;
  // contact messages: only those with test-ux-m8 email
  const msgs = (await admin.from("contact_messages").select("id,email").like("email", "test-ux-m8-%@example.invalid")).data || [];
  const d2 = await admin.from("contact_messages").delete().in("id", msgs.map((m) => m.id)).select("id");
  if (d2.error) log.errors.push(d2.error.message); log.deleted.contactMessages = (d2.data || []).length;
  // users
  let users = 0, profiles = 0;
  for (const id of ids.users) {
    const u = await admin.auth.admin.getUserById(id);
    if (u.error || !u.data.user) continue;
    if (!/^test-ux-m8-.*@example\.invalid$/.test(u.data.user.email || "")) { log.errors.push("skip non-test user"); continue; }
    const p = await admin.from("profiles").delete().eq("id", id).select("id"); profiles += (p.data || []).length;
    const r = await admin.auth.admin.deleteUser(id); if (r.error) log.errors.push(r.error.message); else users++;
  }
  log.deleted.profiles = profiles; log.deleted.authUsers = users;
  // verification
  log.left.contactMessages = (await admin.from("contact_messages").select("id", { count: "exact", head: true }).or("email.like.test-ux-m8-%,name.like.test-ux-m8%")).count;
  log.left.profiles = (await admin.from("profiles").select("id", { count: "exact", head: true }).like("username", "test\\_ux\\_m8%")).count;
  log.left.venues = (await admin.from("venues").select("id", { count: "exact", head: true }).ilike("name", "test-ux-m8%")).count;
  log.left.throttleRows = (await sql("select count(*)::int as n from private.auth_attempts where key like 'test-ux-m8-%'"))[0].n;
  let page = 1, n = 0; for (;;) { const r = await admin.auth.admin.listUsers({ page, perPage: 1000 }); if (r.error) break; n += r.data.users.filter((u) => (u.email || "").startsWith("test-ux-m8-")).length; if (r.data.users.length < 1000) break; page++; }
  log.left.authUsersByEmail = n;
  fs.writeFileSync(`${EV}/cleanup.json`, JSON.stringify(log, null, 2));
  console.log(JSON.stringify(log, null, 2));
})().catch((e) => { console.error("CLEANUP ERROR", e.message); process.exit(1); });
