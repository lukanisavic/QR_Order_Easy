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
function rec(id, status, notes) { results[id] = results[id] || []; results[id].push({ status, notes }); console.log(id, status, JSON.stringify(notes)); fs.writeFileSync(`${EV}/results-recheck.json`, JSON.stringify(results, null, 2)); }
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
async function placeOrder(gc, token, prod = "Espresso") {
  const g = await gc.newPage(); await openGuest(g, token); await openCat(g); await addProd(g, prod, 1);
  await g.getByTestId("cart-button").click(); await g.getByTestId("order-submit").click();
  await g.getByTestId("order-confirmation").waitFor({ timeout: 30000 });
  const num = (await g.getByTestId("order-confirmation").innerText()).match(/#\d+/)[0];
  await g.close(); return num;
}
(async () => {
  const browser = await chromium.launch();
  const S = {};
  try {
    const A = await mkVenue("R"); S.A = A;
    const cat = (await admin.from("categories").insert({ venue_id: A, name: "Pića", position: 1 }).select("id").single()).data.id;
    await admin.from("products").insert([{ venue_id: A, category_id: cat, name: "Espresso", price: 1.5 }, { venue_id: A, category_id: cat, name: "Burger", price: 5.5 }]);
    const tA = []; for (const n of [1, 2, 3]) tA.push((await admin.from("tables").insert({ venue_id: A, number: n, name: `Sto ${n}` }).select("id,token").single()).data);
    const s1 = await mkUser("rana", "staff", A, "test-Ana"); const s2 = await mkUser("rmarko", "staff", A, "test-Marko"); const s3 = await mkUser("rjov", "staff", A, "test-Jovan");
    fs.writeFileSync(`${EV}/recheck-test-data-ids.json`, JSON.stringify({ venue: A, users: [s1.id, s2.id, s3.id] }, null, 2));
    const c1 = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const st1 = await c1.newPage(); await login(st1, s1.email);
    const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const st2 = await c2.newPage(); await login(st2, s2.email);
    await st1.getByTestId("staff-empty").waitFor({ timeout: 30000 }); await st2.getByTestId("staff-empty").waitFor({ timeout: 30000 });
    await rtConnected(st1); await rtConnected(st2);
    const gc = await browser.newContext({ viewport: { width: 390, height: 844 } });

    // AS-132 / AS-129 trials
    const trials = [];
    for (let k = 0; k < 3; k++) {
      const num = await placeOrder(gc, tA[0].token);
      const ac = st2.getByTestId("order-card").filter({ hasText: num }); const ob = st1.getByTestId("order-card").filter({ hasText: num });
      await ac.waitFor({ timeout: 10000 }); await ob.waitFor({ timeout: 10000 });
      const row = { num };
      for (const [btn, label] of [["order-accept", "Prihvaćeno"], ["order-advance", "U pripremi"], ["order-advance", "Spremno"], ["order-advance", "Posluženo"]]) {
        const t0 = Date.now();
        await ac.getByTestId(btn).click();
        const selfMs = label === "Posluženo" ? await waitFor(async () => (await ac.count()) === 0, 10000, 25) : await waitFor(async () => (await ac.getByTestId("order-status").innerText()).includes(label), 10000, 25);
        const tSelf = Date.now();
        const obMs = label === "Posluženo" ? await waitFor(async () => (await ob.count()) === 0, 10000, 25) : await waitFor(async () => (await ob.getByTestId("order-status").innerText()).includes(label), 10000, 25);
        row[label] = { actorOwnUiMs: tSelf - t0, otherPanelMsFromClick: obMs < 0 ? -1 : Date.now() - t0, otherPanelMsAfterActorUi: obMs < 0 ? -1 : Date.now() - tSelf };
        if (label === "Prihvaćeno") { row.acceptedByOnActor = await ac.getByTestId("order-accepted-by").innerText({ timeout: 3000 }).catch(() => null); row.acceptedByOnOther = await ob.getByTestId("order-accepted-by").innerText({ timeout: 3000 }).catch(() => null); if (k === 0) { await shot(st2, "AS-129-recheck-actor-accepted-by"); await shot(st1, "AS-132-recheck-other-panel-accepted"); } }
        await sleep(300);
      }
      trials.push(row); rec("AS-132-recheck", "trial", row);
    }

    // AS-124 order, start observing on st1
    const num124 = await placeOrder(gc, tA[2].token);
    const card = st1.getByTestId("order-card").filter({ hasText: num124 }); await card.waitFor({ timeout: 10000 });
    const created = (await admin.from("orders").select("created_at").eq("venue_id", A).eq("daily_number", Number(num124.slice(1))).single()).data.created_at;
    const obs124 = (async () => {
      const start = Date.now(); const seen = [];
      let last = null;
      while (Date.now() - start < 200000) {
        const txt = await card.getByTestId("order-time-ago").innerText().catch(() => "?");
        if (txt !== last) { seen.push({ secSinceCardSeen: Math.round((Date.now() - start) / 1000), pageNowMinusCreatedSec: Math.round((await st1.evaluate(() => Date.now()) - Date.parse(created)) / 1000), text: txt, visibility: await st1.evaluate(() => document.visibilityState) }); last = txt; if (seen.length === 1) await shot(st1, "AS-124-recheck-start"); if (/2/.test(txt)) break; }
        await sleep(1000);
      }
      await shot(st1, "AS-124-recheck-end");
      return { created, seen, navEntries: await navCount(st1) };
    })();

    // AS-080 recheck with st2
    await st2.goto(BASE + "/osoblje/proizvodi"); const bRow = st2.getByTestId("staff-product").filter({ hasText: "Burger" }); await bRow.waitFor({ timeout: 20000 });
    await bRow.getByTestId("staff-product-toggle").click();
    await waitFor(async () => (await bRow.getByTestId("staff-product-state").innerText()) === "Trenutno nema", 10000);
    const dbAfterOff = (await admin.from("products").select("is_unavailable").eq("venue_id", A).eq("name", "Burger").single()).data;
    await bRow.getByTestId("staff-product-toggle").click();
    const tBack = Date.now();
    await waitFor(async () => (await bRow.getByTestId("staff-product-state").innerText()) === "Ima", 10000);
    const dbAfterOn = await waitFor(async () => (await admin.from("products").select("is_unavailable").eq("venue_id", A).eq("name", "Burger").single()).data.is_unavailable === false, 10000, 200);
    const g = await gc.newPage(); const polls = [];
    const msGuest = await waitFor(async () => { await openGuest(g, tA[1].token); await openCat(g); const gb = g.locator('[data-testid="guest-product"]', { hasText: "Burger" }); const r = { t: Date.now() - tBack, unav: await gb.getByTestId("product-unavailable").count(), add: await gb.getByTestId("product-add").count() }; polls.push(r); return r.add === 1 && r.unav === 0; }, 30000, 1000);
    await shot(g, "AS-080-recheck-guest"); await shot(st2, "AS-080-recheck-staff");
    rec("AS-080-recheck", msGuest >= 0 ? "PASS" : "FAIL", { dbAfterOff, dbFlippedBackMs: dbAfterOn, guestPolls: polls, staffState: await bRow.getByTestId("staff-product-state").innerText() });
    await g.close();

    // AS-126 reload state
    const c3 = await browser.newContext(); const st3 = await c3.newPage(); await login(st3, s3.email);
    await st3.getByTestId("sound-enable").click(); await waitFor(async () => (await st3.getByTestId("sound-status").getAttribute("data-sound")) === "on", 10000);
    await st3.getByTestId("sound-mute").click(); await sleep(300);
    await st3.reload(); await st3.getByTestId("sound-status").waitFor();
    const states = []; for (let i = 0; i < 6; i++) { states.push(await st3.getByTestId("sound-status").getAttribute("data-sound")); await sleep(500); }
    await shot(st3, "AS-126-recheck-muted-after-reload");
    rec("AS-126-recheck", states[states.length - 1] === "muted" ? "PASS" : "FAIL", { statesEvery500msAfterReload: states, storage: await st3.evaluate(() => localStorage.getItem("staff-sound-settings")) });
    await c3.close();

    const r124 = await obs124;
    rec("AS-124-recheck", r124.seen.length >= 2 ? "PASS" : "FAIL", r124);
    await c1.close(); await c2.close(); await gc.close();
  } catch (e) {
    rec("ERROR", "ERROR", { message: String((e && e.stack) || e).slice(0, 1500) });
  } finally {
    await browser.close();
    const a = admin; const log = {};
    for (const id of created.venues) { await a.from("service_requests").delete().eq("venue_id", id); await a.from("orders").delete().eq("venue_id", id); await a.from("products").delete().eq("venue_id", id); await a.from("tables").delete().eq("venue_id", id); await a.from("categories").delete().eq("venue_id", id); }
    for (const id of created.users) await a.from("profiles").delete().eq("id", id);
    for (const id of created.users) { const r = await a.auth.admin.deleteUser(id); log["user " + id] = r.error ? r.error.message : "deleted"; }
    for (const id of created.venues) { const r = await a.from("venues").delete().eq("id", id); log["venue " + id] = r.error ? r.error.message : "deleted"; }
    const leftV = (await a.from("venues").select("id").like("name", "test-ux-m6%")).data;
    const leftP = (await a.from("profiles").select("id").like("username", "test.uxm6%")).data;
    const out = { created, log, leftVenues: leftV, leftProfiles: leftP };
    console.log("CLEANUP", JSON.stringify(out));
    fs.writeFileSync(`${EV}/recheck-cleanup.json`, JSON.stringify(out, null, 2));
  }
})();
