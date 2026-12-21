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
function rec(id, status, notes) { results[id] = results[id] || []; results[id].push({ status, notes }); console.log(id, status, JSON.stringify(notes)); fs.writeFileSync(`${EV}/results.json`, JSON.stringify(results, null, 2)); }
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
async function partSetupAndShell(browser, S) {
  const A = await mkVenue("A"); const B = await mkVenue("B");
  S.A = A; S.B = B;
  S.cat = (await admin.from("categories").insert({ venue_id: A, name: "Pića", position: 1 }).select("id").single()).data.id;
  S.cat2 = (await admin.from("categories").insert({ venue_id: A, name: "Hrana", position: 2 }).select("id").single()).data.id;
  const prods = (await admin.from("products").insert([
    { venue_id: A, category_id: S.cat, name: "Espresso", price: 1.5 },
    { venue_id: A, category_id: S.cat, name: "Sok", price: 3.5 },
    { venue_id: A, category_id: S.cat, name: "Burger", price: 5.5 },
  ]).select("id,name")).data;
  S.burgerId = prods.find((p) => p.name === "Burger").id;
  S.tA = [];
  for (const n of [1, 2, 3]) S.tA.push((await admin.from("tables").insert({ venue_id: A, number: n, name: `Sto ${n}` }).select("id,token").single()).data);
  const catB = (await admin.from("categories").insert({ venue_id: B, name: "Pića", position: 1 }).select("id").single()).data.id;
  await admin.from("products").insert({ venue_id: B, category_id: catB, name: "Espresso", price: 1.5 });
  S.tB = (await admin.from("tables").insert({ venue_id: B, number: 1, name: "Sto 1" }).select("id,token").single()).data;
  S.s1 = await mkUser("ana", "staff", A, "test-Ana");
  S.s2 = await mkUser("marko", "staff", A, "test-Marko");
  S.ow = await mkUser("vl", "owner", A, "test-Vlasnik");
  fs.writeFileSync(`${EV}/test-data-ids.json`, JSON.stringify({ sfx, venues: { A, B }, users: { staffAna: S.s1.id, staffMarko: S.s2.id, owner: S.ow.id } }, null, 2));

  S.c1 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await S.c1.addInitScript(AUDIO_HOOK);
  const st1 = S.st1 = await S.c1.newPage();
  await login(st1, S.s1.email);
  rec("AS-140", "info", { landedOn: new URL(st1.url()).pathname });
  await st1.getByTestId("staff-empty").waitFor({ timeout: 30000 });
  for (const [w, h, n] of [[390, 844, "phone"], [820, 1180, "tablet"], [1440, 900, "desktop"]]) {
    await st1.setViewportSize({ width: w, height: h }); await sleep(500);
    const m = await st1.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    const navVisible = await st1.getByTestId("staff-nav").isVisible();
    const links = await st1.getByTestId("staff-nav").getByRole("link").allInnerTexts();
    await shot(st1, `AS-140-${n}-${w}`);
    rec("AS-140", m.sw <= m.cw && navVisible ? "PASS" : "FAIL", { viewport: n, ...m, navVisible, links });
  }
  for (const path of ["/panel", "/panel/proizvodi", "/panel/kategorije", "/panel/stolovi", "/panel/zaposleni", "/panel/statistika", "/panel/podesavanja", "/panel/porudzbine"]) {
    const resp = await st1.goto(BASE + path); await sleep(300);
    const final = new URL(st1.url()).pathname;
    rec("AS-038", final.startsWith("/panel") ? "FAIL" : "PASS", { tried: path, status: resp && resp.status(), final });
  }
  await st1.goto(BASE + "/panel/stolovi"); await sleep(300); await shot(st1, "AS-038-staff-to-panel-stolovi");

  await st1.goto(BASE + "/osoblje");
  await st1.getByTestId("sound-status").waitFor({ timeout: 30000 });
  let ss = await st1.getByTestId("sound-status").getAttribute("data-sound");
  await shot(st1, "AS-128-sound-not-active");
  rec("AS-128", ss === "off" && (await st1.getByTestId("sound-enable").isVisible()) ? "PASS" : "FAIL", { before: ss, text: await st1.getByTestId("sound-status").innerText() });
  await st1.getByTestId("sound-enable").click();
  await waitFor(async () => (await st1.getByTestId("sound-status").getAttribute("data-sound")) === "on", 10000);
  ss = await st1.getByTestId("sound-status").getAttribute("data-sound");
  await shot(st1, "AS-128-sound-active");
  rec("AS-128", ss === "on" ? "PASS" : "FAIL", { after: ss, text: await st1.getByTestId("sound-status").innerText(), sounds: await st1.evaluate(() => window.__sounds) });

  S.c2 = await browser.newContext({ viewport: { width: 820, height: 1180 } });
  const st2 = S.st2 = await S.c2.newPage();
  await login(st2, S.s2.email);
  await st2.getByTestId("staff-empty").waitFor({ timeout: 30000 });
  await rtConnected(st1); await rtConnected(st2);
  S.gc = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  S.userCli = createClient(URL_, PUB, { auth: { persistSession: false } });
  const si = await S.userCli.auth.signInWithPassword({ email: S.s1.email, password: PW });
  if (si.error) rec("SETUP", "warn", { staffApiLogin: si.error.message });
}
async function partOrders(browser, S) {
  const { st1, st2, gc, A, B, tA, tB } = S;
  const g1 = S.g1 = await gc.newPage();
  await openGuest(g1, tA[0].token); await openCat(g1);
  await addProd(g1, "Espresso", 2); await addProd(g1, "Sok", 1);
  await g1.getByTestId("cart-button").click();
  await g1.locator('[data-testid="cart-item"]', { hasText: "Espresso" }).getByTestId("cart-item-note-input").fill("bez šećera");
  const note = g1.getByTestId("order-note-input");
  await note.fill("x".repeat(205));
  const noteLen = (await note.inputValue()).length;
  await shot(g1, "AS-174-note-limit-200");
  rec("AS-174", noteLen === 200 ? "PASS" : "FAIL", { typed: 205, kept: noteLen, maxLength: await note.getAttribute("maxlength") });
  await note.fill("Žurimo, hvala");
  await shot(g1, "AS-174-order-note");
  const nav0 = await navCount(st1);
  const snd0 = (await st1.evaluate(() => window.__sounds)).length;
  await g1.getByTestId("order-submit").click();
  await g1.getByTestId("order-confirmation").waitFor({ timeout: 30000 });
  const tConf = Date.now();
  const appear = await waitFor(async () => (await st1.getByTestId("order-card").count()) === 1, 10000, 50);
  const elapsed = appear < 0 ? -1 : Date.now() - tConf;
  const nav1 = await navCount(st1);
  await shot(st1, "AS-122-AS-123-order-card");
  rec("AS-122", elapsed >= 0 && elapsed < 2000 && nav0 === nav1 ? "PASS" : "FAIL", { msFromGuestConfirmationToCard: elapsed, navEntriesBefore: nav0, after: nav1 });
  const card1 = st1.getByTestId("order-card").first();
  const items = await card1.getByTestId("order-item").allInnerTexts();
  const info = { table: await card1.getByTestId("order-table").innerText(), items, note: await card1.getByTestId("order-note").innerText(), total: await card1.getByTestId("order-total").innerText(), number: await card1.getByTestId("order-number").innerText() };
  const j = items.join("|");
  rec("AS-123", info.table === "Sto 1" && /2\s*×\s*Espresso/.test(j) && j.includes("bez šećera") && j.includes("Sok") && /6,50\s€/.test(info.total) ? "PASS" : "FAIL", info);
  rec("AS-175", info.note.includes("Žurimo, hvala") ? "PASS" : "FAIL", { note: info.note });
  await sleep(1500);
  const sounds1 = (await st1.evaluate(() => window.__sounds)).slice(snd0);
  rec("AS-125", sounds1.length >= 1 ? "PASS" : "FAIL", { soundsAfterOrder: sounds1 });
  S.orderSoundLen = sounds1[0] && sounds1[0].len;
  await shot(g1, "AS-178-guest-confirmation");
  rec("AS-178", "info", { guestConfirmation: await g1.getByTestId("order-confirmation").innerText(), staffNumber: info.number });
  S.ta0 = await card1.getByTestId("order-time-ago").innerText();

  await g1.reload(); await g1.getByTestId("guest-menu").waitFor(); await openCat(g1);
  await addProd(g1, "Burger", 1);
  await g1.getByTestId("cart-button").click();
  await g1.getByTestId("order-submit").click();
  await g1.getByTestId("order-confirmation").waitFor({ timeout: 30000 });
  await waitFor(async () => (await st1.getByTestId("order-card").count()) === 2, 10000);
  const nums = await st1.getByTestId("order-number").allInnerTexts();
  await g1.reload(); await g1.getByTestId("guest-menu").waitFor();
  await g1.getByTestId("my-orders-button").click();
  await g1.getByTestId("my-order").first().waitFor({ timeout: 15000 });
  await waitFor(async () => (await g1.getByTestId("my-order").count()) === 2, 10000);
  const gnums = await g1.getByTestId("my-order-number").allInnerTexts();
  await shot(g1, "AS-178-guest-my-orders");
  await shot(st1, "AS-178-staff-numbers");
  rec("AS-178", gnums.includes("#1") && gnums.includes("#2") && nums.includes("#1") && nums.includes("#2") ? "PASS" : "FAIL", { staffNumbers: nums, guestNumbers: gnums });
  await g1.getByTestId("my-orders-close").click().catch(() => {});

  const yest = new Date(Date.now() - 864e5).toISOString();
  S.devTok = "00000000-0000-4000-8000-0000000000aa";
  const yIns = [];
  for (let i = 0; i < 3; i++) { const r = await admin.from("orders").insert({ venue_id: B, table_id: tB.id, table_name: "Sto 1", device_token: S.devTok, created_at: yest }).select("daily_number,order_day").single(); yIns.push(r.error ? { err: r.error.message } : r.data); }
  const gB = await gc.newPage();
  await openGuest(gB, tB.token); await openCat(gB); await addProd(gB, "Espresso", 1);
  await gB.getByTestId("cart-button").click(); await gB.getByTestId("order-submit").click();
  await gB.getByTestId("order-confirmation").waitFor({ timeout: 30000 });
  const confB = await gB.getByTestId("order-confirmation").innerText();
  await shot(gB, "AS-177-venueB-today-first");
  const bAll = (await admin.from("orders").select("daily_number,order_day,created_at").eq("venue_id", B).order("created_at")).data;
  const aAll = (await admin.from("orders").select("daily_number,order_day").eq("venue_id", A).order("created_at")).data;
  const bToday = bAll.filter((o) => o.created_at > new Date(Date.now() - 3600e3).toISOString()).map((o) => o.daily_number);
  rec("AS-177", JSON.stringify(bToday) === "[1]" && aAll.map((o) => o.daily_number).join() === "1,2" && yIns.every((y) => y.daily_number) ? "PASS" : "FAIL", { venueA: aAll, venueByesterday: yIns, venueBtoday: bToday, guestBConfirmation: confB });
  await gB.close();

  // reject #2
  const card2 = st1.getByTestId("order-card").filter({ hasText: "#2" });
  await card2.getByTestId("order-reject").click();
  const dlg = st1.getByTestId("reject-dialog");
  await dlg.waitFor();
  const confirmBtn = st1.getByTestId("reject-confirm");
  const disEmpty = await confirmBtn.isDisabled();
  await st1.getByTestId("reject-reason").fill("    ");
  const disSpaces = await confirmBtn.isDisabled();
  let spacesResult = null;
  if (!disSpaces) { await confirmBtn.click(); await sleep(1500); spacesResult = { stillOpen: await dlg.isVisible(), err: await st1.getByTestId("reject-error").innerText({ timeout: 1000 }).catch(() => null) }; }
  await shot(st1, "AS-130-reject-needs-reason");
  const stillPending = (await admin.from("orders").select("status").eq("venue_id", A).eq("daily_number", 2).single()).data.status;
  await st1.getByTestId("reject-reason").fill("Nema više burgera");
  await confirmBtn.click();
  await waitFor(async () => (await st1.getByTestId("order-card").filter({ hasText: "#2" }).count()) === 0, 10000);
  const rj = (await admin.from("orders").select("status,reject_reason").eq("venue_id", A).eq("daily_number", 2).single()).data;
  await shot(st1, "AS-130-after-reject");
  const st2Gone = await waitFor(async () => (await st2.getByTestId("order-card").filter({ hasText: "#2" }).count()) === 0, 5000);
  rec("AS-130", disEmpty && (disSpaces || (spacesResult && spacesResult.stillOpen)) && stillPending === "pending" && rj.status === "rejected" && rj.reject_reason === "Nema više burgera" ? "PASS" : "FAIL", { confirmDisabledEmpty: disEmpty, confirmDisabledSpaces: disSpaces, spacesResult, statusBeforeReason: stillPending, after: rj, st2RemovedMs: st2Gone });

  // accept/advance #1
  const s1card = st1.getByTestId("order-card").filter({ hasText: "#1" });
  const s2card = st2.getByTestId("order-card").filter({ hasText: "#1" });
  const btnsBefore = await s1card.getByRole("button").allInnerTexts();
  await s1card.getByTestId("order-accept").click();
  const syncAccept = await waitFor(async () => /Primljen/i.test(await s2card.getByTestId("order-status").innerText()), 10000, 50);
  await sleep(500);
  const acc = (await admin.from("orders").select("status,accepted_by,accepted_by_name").eq("venue_id", A).eq("daily_number", 1).single()).data;
  const accBy = await s1card.getByTestId("order-accepted-by").innerText({ timeout: 2000 }).catch(() => null);
  await shot(st1, "AS-129-accepted");
  await shot(st2, "AS-132-other-panel-accepted");
  rec("AS-129", acc.status === "accepted" && acc.accepted_by === S.s1.id && accBy && accBy.includes("test-Ana") ? "PASS" : "FAIL", { db: acc, shownAcceptedBy: accBy, status: await s1card.getByTestId("order-status").innerText() });
  rec("AS-132", syncAccept >= 0 && syncAccept < 2000 ? "PASS" : "FAIL", { step: "accepted", msOnSecondPanel: syncAccept });
  const steps = [];
  for (const to of ["U pripremi", "Spremno", "Posluženo"]) {
    const actor = to === "Posluženo" ? s2card : s1card;
    const observer = to === "Posluženo" ? s1card : s2card;
    const btns = await actor.getByRole("button").allInnerTexts().catch(() => []);
    const before = await actor.getByTestId("order-status").innerText();
    await actor.getByTestId("order-advance").click();
    const ms = to === "Posluženo" ? await waitFor(async () => (await observer.count()) === 0, 10000, 50) : await waitFor(async () => (await observer.getByTestId("order-status").innerText()).includes(to), 10000, 50);
    steps.push({ statusBefore: before, buttonsBefore: btns, to, msOnOtherPanel: ms });
    if (to === "Spremno") await shot(st1, "AS-131-ready-only-next-button");
    if (to === "U pripremi") await shot(st2, "AS-132-other-panel-preparing");
  }
  for (const s of steps) rec("AS-132", s.msOnOtherPanel >= 0 && s.msOnOtherPanel < 2000 ? "PASS" : "FAIL", { step: s.to, ms: s.msOnOtherPanel });
  const fin = (await admin.from("orders").select("id,status,served_by,served_by_name,accepted_at,preparing_at,ready_at,served_at").eq("venue_id", A).eq("daily_number", 1).single()).data;
  rec("AS-131", steps.every((s) => s.buttonsBefore.length === 1) && fin.status === "served" ? "PASS" : "FAIL", { buttonsBeforeAccept: btnsBefore, steps, final: fin });
  const back = await S.userCli.from("orders").update({ status: "ready" }).eq("id", fin.id).select("status");
  const after = (await admin.from("orders").select("status").eq("id", fin.id).single()).data.status;
  rec("AS-131", after === "served" ? "PASS" : "FAIL", { directBackwardUpdateAsStaff: { error: back.error && back.error.message, rows: back.data }, statusAfter: after });
}
async function partRequests(browser, S) {
  const { st1, st2, gc, A, tA, g1 } = S;
  const g2 = S.g2 = await gc.newPage();
  await openGuest(g2, tA[1].token); await openCat(g2); await addProd(g2, "Espresso", 1);
  await g2.getByTestId("cart-button").click(); await g2.getByTestId("order-submit").click();
  await g2.getByTestId("order-confirmation").waitFor({ timeout: 30000 });
  const c3 = st1.getByTestId("order-card").filter({ hasText: "#3" });
  await c3.waitFor({ timeout: 10000 });
  const tStart = Date.now();
  const navT0 = await navCount(st1);
  const taA = await c3.getByTestId("order-time-ago").innerText();
  await shot(st1, "AS-124-time-ago-start");

  const sndBefore = (await st1.evaluate(() => window.__sounds)).length;
  await g1.reload(); await g1.getByTestId("guest-menu").waitFor();
  await g1.getByTestId("call-waiter").click();
  await g1.getByTestId("service-confirmation").waitFor({ timeout: 30000 });
  const rq = st1.getByTestId("service-request-card");
  const rqMs = await waitFor(async () => (await rq.count()) >= 1, 10000, 50);
  await sleep(1200);
  const sndW = (await st1.evaluate(() => window.__sounds)).slice(sndBefore);
  const wInfo = { table: await rq.first().getByTestId("request-table").innerText(), kind: await rq.first().getByTestId("request-kind").innerText(), dataKind: await rq.first().getAttribute("data-kind"), page: new URL(st1.url()).pathname, msAfterGuestConfirm: rqMs };
  const sameScreen = (await st1.getByTestId("service-requests").count()) === 1 && (await st1.getByTestId("order-card").count()) >= 1;
  await shot(st1, "AS-133-waiter-call-in-list");
  const sndW2 = (await st1.evaluate(() => window.__sounds)).length;
  await g1.getByTestId("want-to-pay").click(); await g1.getByTestId("pay-card").click();
  await waitFor(async () => (await rq.count()) >= 2, 15000);
  await sleep(1200);
  const sndPay = (await st1.evaluate(() => window.__sounds)).slice(sndW2);
  await g2.reload(); await g2.getByTestId("guest-menu").waitFor();
  await g2.getByTestId("want-to-pay").click(); await g2.getByTestId("pay-cash").click();
  await waitFor(async () => (await rq.count()) >= 3, 15000);
  await sleep(1200);
  const sndAll = (await st1.evaluate(() => window.__sounds)).slice(sndBefore);
  const reqs = [];
  for (let i = 0; i < (await rq.count()); i++) { const r = rq.nth(i); reqs.push({ table: await r.getByTestId("request-table").innerText(), kind: await r.getByTestId("request-kind").innerText(), dataKind: await r.getAttribute("data-kind"), text: (await r.innerText()).replace(/\n/g, " | ") }); }
  await shot(st1, "AS-133-AS-190-requests");
  rec("AS-133", wInfo.table === "Sto 1" && rqMs >= 0 && sameScreen && sndW.length >= 1 && sndPay.length >= 1 ? "PASS" : "FAIL", { waiter: wInfo, sameScreenAsOrders: sameScreen, soundsOnWaiter: sndW, soundsOnPayCard: sndPay, allRequests: reqs });
  const payReqs = reqs.filter((r) => r.dataKind && r.dataKind.startsWith("pay"));
  const noAmount = payReqs.every((r) => !/€|\d+[.,]\d{2}/.test(r.text)) && (await st1.getByTestId("request-total").count()) === 0;
  rec("AS-190", payReqs.length === 2 && payReqs.some((r) => r.table === "Sto 1" && r.dataKind === "pay_card") && payReqs.some((r) => r.table === "Sto 2" && r.dataKind === "pay_cash") && noAmount ? "PASS" : "FAIL", { payReqs, noAmount });
  rec("AS-179", sndAll.length >= 3 && S.orderSoundLen && sndAll.every((s) => s.len !== S.orderSoundLen) ? "PASS" : "FAIL", { orderSoundBufferLength: S.orderSoundLen, serviceSounds: sndAll });

  await st2.goto(BASE + "/osoblje/stolovi"); await st2.getByTestId("tables-list").waitFor({ timeout: 30000 });
  await sleep(1500);
  const tilesActive = await tiles(st2);
  const freeCount = await st2.getByTestId("table-free").count();
  await shot(st2, "AS-135-tables-with-activity");
  rec("AS-135", "check", { tiles: tilesActive, freeTiles: freeCount, expected: "Sto 1: waiter+card pay (order 1 served), Sto 2: active order #3 + cash pay, Sto 3: free" });

  const waitLeft = 65000 - (Date.now() - tStart);
  if (waitLeft > 0) await sleep(waitLeft);
  const taB = await c3.getByTestId("order-time-ago").innerText();
  const navT1 = await navCount(st1);
  await shot(st1, "AS-124-time-ago-after-65s");
  rec("AS-124", taA !== taB && navT0 === navT1 ? "PASS" : "FAIL", { start: taA, after65s: taB, navBefore: navT0, navAfter: navT1, order1InitialText: S.ta0 });

  const before134 = await rq.count();
  await rq.filter({ hasText: "Sto 1" }).first().getByTestId("request-resolve").click();
  await waitFor(async () => (await rq.count()) === before134 - 1, 10000);
  const mid = await rq.count();
  const st2Tiles1 = await tiles(st2);
  let guard = 0;
  while ((await rq.count()) > 0 && guard++ < 6) { const n = await rq.count(); await rq.first().getByTestId("request-resolve").click(); await waitFor(async () => (await rq.count()) === n - 1, 10000); }
  const dbReq = (await admin.from("service_requests").select("kind,resolved_at,resolved_by_name").eq("venue_id", A)).data;
  await shot(st1, "AS-134-all-resolved");
  rec("AS-134", mid === before134 - 1 && (await rq.count()) === 0 && dbReq.every((r) => r.resolved_at) ? "PASS" : "FAIL", { before: before134, afterFirst: mid, after: await rq.count(), db: dbReq });

  await sleep(1500);
  const tilesMid = await tiles(st2);
  await shot(st2, "AS-136-table2-still-busy-order-open");
  const c3b = st1.getByTestId("order-card").filter({ hasText: "#3" });
  await c3b.getByTestId("order-accept").click(); await waitFor(async () => (await c3b.getByTestId("order-advance").count()) === 1, 10000);
  for (const to of ["U pripremi", "Spremno"]) { await c3b.getByTestId("order-advance").click(); await waitFor(async () => (await c3b.getByTestId("order-status").innerText()).includes(to), 10000); }
  await c3b.getByTestId("order-advance").click();
  await waitFor(async () => (await st1.getByTestId("order-card").count()) === 0, 10000);
  const freeMs = await waitFor(async () => (await st2.getByTestId("table-free").count()) === 3, 10000, 100);
  const tilesEnd = await tiles(st2);
  await shot(st2, "AS-136-all-tables-free");
  rec("AS-136", freeMs >= 0 ? "PASS" : "FAIL", { afterFirstResolve: st2Tiles1, afterAllRequestsResolved: tilesMid, afterOrder3Served: tilesEnd, msUntilAllFreeWithoutReload: freeMs });
}
async function partRest(browser, S) {
  const { st1, gc, A, tA } = S;
  const seedOld = async (days) => { const ts = new Date(Date.now() - days * 864e5).toISOString(); const r = await admin.from("orders").insert({ venue_id: A, table_id: tA[2].id, table_name: "Sto 3", device_token: S.devTok, created_at: ts, note: `test-old-${days}d` }).select("id,daily_number").single(); if (r.error) return { err: r.error.message }; await admin.from("order_items").insert({ order_id: r.data.id, name_snapshot: "Espresso", price_snapshot: 1.5, quantity: 1 }); const steps = [{ status: "accepted", accepted_at: ts, accepted_by: S.s2.id }, { status: "preparing", preparing_at: ts }, { status: "ready", ready_at: ts }, { status: "served", served_at: ts, served_by: S.s2.id }]; const out = []; for (const u of steps) { const x = await admin.from("orders").update(u).eq("id", r.data.id).select("status"); out.push(x.error ? x.error.message : x.data[0].status); } return { id: r.data.id, number: r.data.daily_number, steps: out }; };
  const old6 = await seedOld(6); const old8 = await seedOld(8);
  await st1.goto(BASE + "/osoblje/istorija"); await st1.getByTestId("history").waitFor({ timeout: 30000 });
  await waitFor(async () => (await st1.getByTestId("history-card").count()) >= 2, 15000);
  await sleep(1000);
  const hist = (await st1.getByTestId("history-card").allInnerTexts()).map((x) => x.replace(/\n/g, " | "));
  await shot(st1, "AS-137-history");
  const h = hist.join(" || ");
  rec("AS-137", h.includes("#1") && h.includes("#3") && h.includes("test-old-6d") && !h.includes("test-old-8d") && !/#2\b/.test(h) ? "PASS" : "FAIL", { seed6daysAgo: old6, seed8daysAgo: old8, cards: hist });

  await st1.goto(BASE + "/osoblje/proizvodi"); await st1.getByTestId("staff-products").waitFor({ timeout: 30000 });
  const bRow = st1.getByTestId("staff-product").filter({ hasText: "Burger" });
  await bRow.waitFor({ timeout: 15000 });
  const rowControls = await bRow.locator("button, input, select, a, textarea").count();
  const stateBefore = await bRow.getByTestId("staff-product-state").innerText();
  await bRow.getByTestId("staff-product-toggle").click();
  await waitFor(async () => (await bRow.getByTestId("staff-product-state").innerText()) !== stateBefore, 10000);
  const stateAfter = await bRow.getByTestId("staff-product-state").innerText();
  await shot(st1, "AS-079-staff-marked-unavailable");
  const g3 = await gc.newPage(); await openGuest(g3, tA[2].token); await openCat(g3);
  const gb = g3.locator('[data-testid="guest-product"]', { hasText: "Burger" });
  const unav = await gb.getByTestId("product-unavailable").count(); const addBtn = await gb.getByTestId("product-add").count();
  await shot(g3, "AS-079-guest-sees-unavailable");
  rec("AS-079", unav === 1 && addBtn === 0 ? "PASS" : "FAIL", { staffStateBefore: stateBefore, staffStateAfter: stateAfter, guestUnavailableBadge: unav, guestAddButtons: addBtn });
  await bRow.getByTestId("staff-product-toggle").click();
  await waitFor(async () => (await bRow.getByTestId("staff-product-state").innerText()) === stateBefore, 10000);
  const stateBack = await bRow.getByTestId("staff-product-state").innerText();
  await openGuest(g3, tA[2].token); await openCat(g3);
  const unav2 = await gb.getByTestId("product-unavailable").count(); const add2 = await gb.getByTestId("product-add").count();
  await shot(g3, "AS-080-guest-sees-available");
  await shot(st1, "AS-080-staff-available-again");
  rec("AS-080", unav2 === 0 && add2 === 1 ? "PASS" : "FAIL", { staffState: stateBack, guestUnavailable: unav2, guestAdd: add2 });
  await g3.close();
  const tries = {};
  tries.price = await S.userCli.from("products").update({ price: 0.01 }).eq("id", S.burgerId).select("id");
  tries.name = await S.userCli.from("products").update({ name: "Hakovano" }).eq("id", S.burgerId).select("id");
  tries.category = await S.userCli.from("products").update({ category_id: S.cat2 }).eq("id", S.burgerId).select("id");
  tries.del = await S.userCli.from("products").delete().eq("id", S.burgerId).select("id");
  tries.availOk = await S.userCli.from("products").update({ is_unavailable: false }).eq("id", S.burgerId).select("id");
  const pAfter = (await admin.from("products").select("*").eq("id", S.burgerId).single()).data;
  const tsum = Object.fromEntries(Object.entries(tries).map(([k, v]) => [k, { error: v.error && v.error.message, rows: v.data && v.data.length }]));
  rec("AS-081", pAfter && Number(pAfter.price) === 5.5 && pAfter.name === "Burger" && pAfter.category_id === S.cat ? "PASS" : "FAIL", { controlsInStaffRow: rowControls, rowText: (await bRow.innerText()).replace(/\n/g, " | "), directCallsAsStaff: tsum, productAfter: pAfter && { name: pAfter.name, price: pAfter.price, categoryUnchanged: pAfter.category_id === S.cat } });

  // volume
  await st1.goto(BASE + "/osoblje"); await st1.getByTestId("sound-enable").click();
  await waitFor(async () => (await st1.getByTestId("sound-status").getAttribute("data-sound")) === "on", 10000);
  await st1.getByTestId("sound-volume").fill("40"); await sleep(500);
  const ls1 = await st1.evaluate(() => localStorage.getItem("staff-sound-settings"));
  await st1.reload(); await st1.getByTestId("sound-enable").click();
  await waitFor(async () => (await st1.getByTestId("sound-status").getAttribute("data-sound")) === "on", 10000);
  const volAfter = await st1.getByTestId("sound-volume").inputValue();
  await shot(st1, "AS-127-volume-40-after-reload");
  const st1b = await S.c1.newPage(); await st1b.goto(BASE + "/osoblje"); await st1b.getByTestId("sound-enable").click();
  await waitFor(async () => (await st1b.getByTestId("sound-status").getAttribute("data-sound")) === "on", 10000);
  const volTab = await st1b.getByTestId("sound-volume").inputValue();
  await st1b.close();
  const otherDevice = await S.st2.evaluate(() => localStorage.getItem("staff-sound-settings"));
  rec("AS-127", volAfter === "40" && volTab === "40" ? "PASS" : "FAIL", { localStorage: ls1, afterReload: volAfter, newTabSameDevice: volTab, otherDeviceStorage: otherDevice });

  // mute
  await st1.getByTestId("sound-mute").click(); await sleep(300);
  const muted = await st1.getByTestId("sound-status").getAttribute("data-sound");
  await shot(st1, "AS-126-muted-state");
  await rtConnected(st1);
  const sm0 = (await st1.evaluate(() => window.__sounds)).length;
  const g4 = await gc.newPage(); await openGuest(g4, tA[2].token); await openCat(g4); await addProd(g4, "Espresso", 1);
  await g4.getByTestId("cart-button").click(); await g4.getByTestId("order-submit").click(); await g4.getByTestId("order-confirmation").waitFor({ timeout: 30000 });
  await waitFor(async () => (await st1.getByTestId("order-card").count()) === 1, 10000); await sleep(1500);
  const smMuted = (await st1.evaluate(() => window.__sounds)).length - sm0;
  await shot(st1, "AS-126-muted-order-arrives");
  await st1.reload(); await st1.getByTestId("sound-status").waitFor();
  const mutedAfterReload = await st1.getByTestId("sound-status").getAttribute("data-sound");
  await st1.getByTestId("sound-unmute").click(); await sleep(400);
  let unm = await st1.getByTestId("sound-status").getAttribute("data-sound");
  const unmFirst = unm;
  if (unm === "off") { await st1.getByTestId("sound-enable").click(); await waitFor(async () => (await st1.getByTestId("sound-status").getAttribute("data-sound")) === "on", 10000); unm = await st1.getByTestId("sound-status").getAttribute("data-sound"); }
  await rtConnected(st1);
  const su0 = (await st1.evaluate(() => window.__sounds)).length;
  await g4.reload(); await g4.getByTestId("guest-menu").waitFor();
  await g4.getByTestId("call-waiter").click(); await g4.getByTestId("service-confirmation").waitFor({ timeout: 30000 });
  await waitFor(async () => (await st1.getByTestId("service-request-card").count()) === 1, 10000); await sleep(1500);
  const suOn = (await st1.evaluate(() => window.__sounds)).length - su0;
  await shot(st1, "AS-126-unmuted-request-sounds");
  rec("AS-126", muted === "muted" && smMuted === 0 && mutedAfterReload === "muted" && unm === "on" && suOn >= 1 ? "PASS" : "FAIL", { stateAfterMute: muted, soundsWhileMuted: smMuted, afterReload: mutedAfterReload, afterUnmuteClick: unmFirst, final: unm, soundsAfterUnmute: suOn });

  // owner
  const oc = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const op = await oc.newPage(); await login(op, S.ow.email);
  const ownerRes = { landed: new URL(op.url()).pathname };
  await op.goto(BASE + "/panel/porudzbine");
  await waitFor(async () => (await op.getByTestId("order-card").count()) >= 1, 20000);
  ownerRes.active = { cards: await op.getByTestId("order-card").count(), requests: await op.getByTestId("service-request-card").count() };
  await shot(op, "AS-138-owner-active");
  await op.goto(BASE + "/panel/porudzbine/stolovi"); await op.getByTestId("tables-list").waitFor({ timeout: 30000 }).catch(() => {});
  ownerRes.tables = await tiles(op); await shot(op, "AS-138-owner-tables");
  await op.goto(BASE + "/panel/porudzbine/istorija"); await waitFor(async () => (await op.getByTestId("history-card").count()) >= 2, 20000);
  const oh = (await op.getByTestId("history-card").filter({ hasText: "Sto 1" }).first().innerText().catch(() => "")).replace(/\n/g, " | ");
  ownerRes.historyCount = await op.getByTestId("history-card").count();
  await shot(op, "AS-139-owner-history-who");
  await op.goto(BASE + "/panel/porudzbine/proizvodi"); await op.getByTestId("staff-products").waitFor({ timeout: 30000 }).catch(() => {});
  await waitFor(async () => (await op.getByTestId("staff-product-toggle").count()) >= 3, 10000);
  ownerRes.products = { rows: await op.getByTestId("staff-product").count(), toggles: await op.getByTestId("staff-product-toggle").count() };
  await shot(op, "AS-138-owner-products");
  await op.goto(BASE + "/panel/porudzbine"); await op.getByTestId("order-card").first().waitFor({ timeout: 20000 });
  await op.getByTestId("order-accept").first().click();
  await waitFor(async () => /Primljen/.test(await op.getByTestId("order-card").first().getByTestId("order-status").innerText()), 10000);
  ownerRes.ownerAccept = (await op.getByTestId("order-card").first().innerText()).replace(/\n/g, " | ");
  await shot(op, "AS-138-owner-accepts");
  rec("AS-138", ownerRes.active.cards >= 1 && ownerRes.tables.length === 3 && ownerRes.historyCount >= 3 && ownerRes.products.toggles >= 3 && /Primljen/.test(ownerRes.ownerAccept) ? "PASS" : "FAIL", ownerRes);
  rec("AS-139", oh.includes("test-Ana") && oh.includes("test-Marko") ? "PASS" : "FAIL", { order1HistoryCard: oh, expected: "accepted by test-Ana, served by test-Marko" });

  for (const [w, hh, n] of [[390, 844, "phone"], [820, 1180, "tablet"]]) {
    await st1.setViewportSize({ width: w, height: hh }); await sleep(500);
    const m = await st1.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    const btn = st1.getByTestId("order-advance").first();
    const bb = (await btn.count()) ? await btn.boundingBox() : null;
    await shot(st1, `AS-140-orders-${n}`);
    rec("AS-140", m.sw <= m.cw ? "PASS" : "FAIL", { screen: "active orders with order + waiter call", viewport: n, ...m, actionButtonBox: bb });
  }
  await oc.close();
}

(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const S = {};
  try {
    await partSetupAndShell(browser, S);
    await partOrders(browser, S);
    await partRequests(browser, S);
    await partRest(browser, S);
  } catch (e) {
    rec("ERROR", "ERROR", { message: String((e && e.stack) || e).slice(0, 1500) });
    try { if (S.st1) await shot(S.st1, "ERROR-staff1"); } catch {}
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
    fs.writeFileSync(`${EV}/cleanup.json`, JSON.stringify(out, null, 2));
  }
})();
