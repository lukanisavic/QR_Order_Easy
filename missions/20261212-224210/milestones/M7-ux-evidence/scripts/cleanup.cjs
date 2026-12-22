const ROOT = "C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy";
const { createRequire } = require("node:module");
const req = createRequire(ROOT + "/package.json");
req("@next/env").loadEnvConfig(ROOT);
const { createClient } = req("@supabase/supabase-js");
const fs = require("node:fs");
const EV = ROOT + "/missions/20261212-224210/milestones/M7-ux-evidence";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ids = JSON.parse(fs.readFileSync(`${EV}/test-data-ids.json`, "utf8"));
(async () => {
  const log = { storageObjects: 0, authUsers: 0, venues: 0, errors: [] };
  const vids = Object.values(ids.venues);
  // extra safety: only delete venues whose name starts with test-ux-m7
  const vrows = (await admin.from("venues").select("id,name").in("id", vids)).data.filter((v) => v.name.startsWith("test-ux-m7"));
  for (const v of vrows) {
    for (const sub of ["", "logo", "categories", "category"]) {
      const prefix = sub ? `${v.id}/${sub}` : v.id;
      const l = await admin.storage.from("venue-images").list(prefix, { limit: 1000 });
      const files = (l.data || []).filter((f) => f.id).map((f) => `${prefix}/${f.name}`);
      if (files.length) { const r = await admin.storage.from("venue-images").remove(files); if (r.error) log.errors.push(r.error.message); else log.storageObjects += r.data.length; }
    }
  }
  // users: from ids + any profile with test_ux_m7 username + staff whose email has test_ux_m7
  const extra = (await admin.from("profiles").select("id,username").ilike("username", "test\\_ux\\_m7\\_%")).data || [];
  const uids = new Set([...Object.values(ids.users), ...extra.map((p) => p.id)]);
  for (const id of uids) {
    const u = await admin.auth.admin.getUserById(id);
    if (u.error || !u.data.user) continue;
    const email = u.data.user.email || "";
    if (!(email.startsWith("test-ux-m7-") && email.endsWith("@example.invalid")) && !email.startsWith("test_ux_m7_")) { log.errors.push("skip non-test user " + id); continue; }
    const r = await admin.auth.admin.deleteUser(id); if (r.error) log.errors.push(r.error.message); else log.authUsers++;
  }
  for (const v of vrows) { const r = await admin.from("venues").delete().eq("id", v.id); if (r.error) log.errors.push(r.error.message); else log.venues++; }
  // verification
  log.left = {
    venues: (await admin.from("venues").select("id", { count: "exact", head: true }).ilike("name", "test-ux-m7%")).count,
    profiles: (await admin.from("profiles").select("id", { count: "exact", head: true }).ilike("username", "test\\_ux\\_m7\\_%")).count,
    authUsersFromIds: 0,
    ordersInVenues: (await admin.from("orders").select("id", { count: "exact", head: true }).in("venue_id", vids)).count,
    dailyStatsRows: (await admin.from("daily_venue_stats").select("venue_id", { count: "exact", head: true }).in("venue_id", vids)).count,
    productStatsRows: (await admin.from("daily_product_stats").select("venue_id", { count: "exact", head: true }).in("venue_id", vids)).count,
    tables: (await admin.from("tables").select("id", { count: "exact", head: true }).in("venue_id", vids)).count,
  };
  for (const id of uids) { const u = await admin.auth.admin.getUserById(id); if (!u.error && u.data.user) log.left.authUsersFromIds++; }
  let storageLeft = 0; for (const v of vids) { const l = await admin.storage.from("venue-images").list(`${v}/logo`); storageLeft += (l.data || []).filter((f) => f.id).length; }
  log.left.storageLogoObjects = storageLeft;
  // auth users with test-ux-m7 email anywhere (first 1000 pages scan)
  let page = 1, emailLeft = 0; for (;;) { const r = await admin.auth.admin.listUsers({ page, perPage: 1000 }); if (r.error) break; emailLeft += r.data.users.filter((u) => (u.email || "").startsWith("test-ux-m7-") || (u.email || "").startsWith("test_ux_m7_")).length; if (r.data.users.length < 1000) break; page++; }
  log.left.authUsersByEmailPattern = emailLeft;
  fs.writeFileSync(`${EV}/cleanup.json`, JSON.stringify(log, null, 2));
  console.log(JSON.stringify(log, null, 2));
})();
