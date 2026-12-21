const ROOT = "C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy";
process.chdir(ROOT);
const { createRequire } = require("node:module");
const req = createRequire(ROOT + "/package.json");
const { loadEnvConfig } = req("@next/env");
loadEnvConfig(ROOT);
const { chromium } = req("@playwright/test");
const { createClient } = req("@supabase/supabase-js");
const fs = require("node:fs");
const EV = ROOT + "/missions/20261212-224210/milestones/M6-ux-evidence";
const BASE = "http://localhost:3000";
const PW = "Lozinka-123";
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(URL_, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const sfx = Date.now().toString(36);
const results = {};
const created = { venues: [], users: [] };
function rec(id, status, notes) { results[id] = results[id] || []; results[id].push({ status, notes }); console.log(id, status, JSON.stringify(notes)); fs.writeFileSync(`${EV}/results-owner-recheck.json`, JSON.stringify(results, null, 2)); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, timeout = 15000, every = 100) { const t = Date.now(); while (Date.now() - t < timeout) { try { if (await fn()) return Date.now() - t; } catch {} await sleep(every); } return -1; }
const shot = (p, name) => p.screenshot({ path: `${EV}/${name}.png`, fullPage: true });
const AUDIO_HOOK = `(() => { window.__sounds = []; const o = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function(...a){ try { window.__sounds.push({ t: Date.now(), len: this.buffer ? this.buffer.length : null, dur: this.buffer ? this.buffer.duration : null }); } catch(e){} return o.apply(this, a); }; })();`;
async function mkVenue(label) {
  const r = await admin.from("venues").insert({ name: `test-ux-m6 ${label} ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 20 * 864e5).toISOString() }).select("id").single();
  if (r.error) throw r.error; created.venues.push(r.data.id); return r.data.id;
}
async function mkUser(tag, role, vid, display) {
  const email = `test-uxm6-${tag}-${sfx}@example.invalid`;
  const c = await admin.auth.admin.createUser({ email, password: PW, email_confirm: true });
  if (c.error) throw c.error; created.users.push(c.data.user.id);
  const p = await admin.from("profiles").insert({ id: c.data.user.id, role, username: `test.uxm6${tag}.${sfx}`.slice(0, 30), venue_id: vid, display_name: display });
  if (p.error) throw p.error; return { email, id: c.data.user.id };
}
async function login(page, email) {
  await page.goto(BASE + "/prijava");
  await page.getByLabel("Korisničko ime ili email").fill(email);
  await page.getByLabel("Lozinka").fill(PW);
  await page.getByRole("button", { name: "Prijavi se" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/prijava"), { timeout: 30000 });
}
async function openGuest(page, token) { await page.goto("about:blank"); await page.goto(`${BASE}/m/${token}`); await page.getByTestId("guest-menu").waitFor({ timeout: 30000 }); }
async function openCat(page) {
  const ok = await waitFor(async () => { if (await page.getByTestId("category-back").isVisible()) return true; await page.getByTestId("guest-category").first().click({ timeout: 2000 }); await page.getByTestId("category-back").waitFor({ timeout: 2000 }); return true; }, 30000, 200);
  if (ok < 0) throw new Error("category not opened");
}
async function addProd(page, name, times = 1) {
  const p = page.locator('[data-testid="guest-product"]', { hasText: name });
  for (let i = 0; i < times; i++) {
    const before = Number((await page.getByTestId("cart-count").textContent({ timeout: 1000 }).catch(() => "0")) || 0);
    const ok = await waitFor(async () => { await p.getByTestId("product-add").click({ timeout: 2000 }); await sleep(300); const n = Number((await page.getByTestId("cart-count").textContent({ timeout: 1000 })) || 0); return n > before; }, 20000, 300);
    if (ok < 0) throw new Error("add failed " + name);
  }
}
async function rtConnected(page) { await page.locator('[data-realtime="connected"]').waitFor({ state: "attached", timeout: 30000 }); await sleep(800); }
const navCount = (p) => p.evaluate(() => performance.getEntriesByType("navigation").length);
const tiles = async (p) => { const out = []; const tt = p.getByTestId("table-tile"); for (let i = 0; i < (await tt.count()); i++) out.push((await tt.nth(i).innerText()).replace(/\n/g, " | ")); return out; };
(async () => {
  const browser = await chromium.launch();
  try {
    const A = await mkVenue("O");
    const cat = (await admin.from("categories").insert({ venue_id: A, name: "Pića", position: 1 }).select("id").single()).data.id;
    await admin.from("products").insert([{ venue_id: A, category_id: cat, name: "Espresso", price: 1.5 }]);
    const t1 = (await admin.from("tables").insert({ venue_id: A, number: 1, name: "Sto 1" }).select("id,token").single()).data;
    const t2 = (await admin.from("tables").insert({ venue_id: A, number: 2, name: "Sto 2" }).select("id,token").single()).data;
    const sa = await mkUser("oana", "staff", A, "test-Ana"); const sm = await mkUser("omarko", "staff", A, "test-Marko"); const ow = await mkUser("ovl", "owner", A, "test-Vlasnik");
    fs.writeFileSync(`${EV}/owner-recheck-test-data-ids.json`, JSON.stringify({ venue: A, users: [sa.id, sm.id, ow.id] }, null, 2));
    const dev = "00000000-0000-4000-8000-0000000000bb";
    const mk = async (tid, tname) => { const r = await admin.from("orders").insert({ venue_id: A, table_id: tid, table_name: tname, device_token: dev }).select("id").single(); await admin.from("order_items").insert({ order_id: r.data.id, name_snapshot: "Espresso", price_snapshot: 1.5, quantity: 2 }); return r.data.id; };
    const served = await mk(t1.id, "Sto 1");
    for (const u of [{ status: "accepted", accepted_at: new Date().toISOString(), accepted_by: sa.id }, { status: "preparing", preparing_at: new Date().toISOString() }, { status: "ready", ready_at: new Date().toISOString() }, { status: "served", served_at: new Date().toISOString(), served_by: sm.id }]) { const x = await admin.from("orders").update(u).eq("id", served); if (x.error) throw x.error; }
    await mk(t2.id, "Sto 2");
    const oc = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const op = await oc.newPage(); await login(op, ow.email);
    const out = {};
    for (const [path, tid, name] of [["/panel/porudzbine", "order-card", "AS-138-owner-active-recheck"], ["/panel/porudzbine/stolovi", "table-tile", "AS-138-owner-tables-recheck"], ["/panel/porudzbine/istorija", "history-card", "AS-139-owner-history-recheck"], ["/panel/porudzbine/proizvodi", "staff-product", "AS-138-owner-products-recheck"]]) {
      await op.goto(BASE + path);
      const ms = await waitFor(async () => (await op.getByTestId(tid).count()) >= 1 && (await op.getByTestId(tid).first().isVisible()), 30000, 200);
      await sleep(1500);
      const vis = await op.getByTestId(tid).first().isVisible().catch(() => false);
      await op.screenshot({ path: `${EV}/${name}.png` });
      out[path] = { msUntilVisible: ms, visibleAtScreenshot: vis, text: (await op.getByTestId(tid).allInnerTexts()).map((x) => x.replace(/\n/g, " | ")) };
    }
    // blank page check: navigate via the tab links (client-side) and sample
    await op.goto(BASE + "/panel/porudzbine/proizvodi"); await op.getByTestId("staff-product").first().waitFor({ timeout: 30000 });
    await op.getByRole("link", { name: "Aktivne" }).click();
    const samples = []; for (let i = 0; i < 10; i++) { samples.push(await op.getByTestId("order-card").count()); await sleep(500); }
    await op.screenshot({ path: `${EV}/AS-138-owner-active-via-tab.png` });
    out.tabNavSamples = samples;
    rec("OWNER-recheck", "info", out);
    await oc.close();
  } catch (e) { rec("ERROR", "ERROR", { message: String((e && e.stack) || e).slice(0, 1500) }); }
  finally {
    await browser.close();
    const a = admin; const log = {};
    for (const id of created.venues) { await a.from("orders").delete().eq("venue_id", id); await a.from("products").delete().eq("venue_id", id); await a.from("tables").delete().eq("venue_id", id); await a.from("categories").delete().eq("venue_id", id); }
    for (const id of created.users) await a.from("profiles").delete().eq("id", id);
    for (const id of created.users) { const r = await a.auth.admin.deleteUser(id); log["user " + id] = r.error ? r.error.message : "deleted"; }
    for (const id of created.venues) { const r = await a.from("venues").delete().eq("id", id); log["venue " + id] = r.error ? r.error.message : "deleted"; }
    const leftV = (await a.from("venues").select("id").like("name", "test-ux-m6%")).data; const leftP = (await a.from("profiles").select("id").like("username", "test.uxm6%")).data;
    const o = { created, log, leftVenues: leftV, leftProfiles: leftP }; console.log("CLEANUP", JSON.stringify(o)); fs.writeFileSync(`${EV}/owner-recheck-cleanup.json`, JSON.stringify(o, null, 2));
  }
})();
