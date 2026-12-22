const ROOT = "C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy";
process.chdir(ROOT);
const { createRequire } = require("node:module");
const req = createRequire(ROOT + "/package.json");
req("@next/env").loadEnvConfig(ROOT);
const { chromium } = req("@playwright/test");
const { createClient } = req("@supabase/supabase-js");
const fs = require("node:fs");
const EV = ROOT + "/missions/20261212-224210/milestones/M7-ux-evidence";
const BASE = "http://localhost:3000";
const PW = "Lozinka-123";
const STAFF_DOMAIN = "staff.qr-order-easy.invalid";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const sfx = Date.now().toString(36);
const results = {};
const created = { sfx, venues: {}, users: {} };
const saveIds = () => fs.writeFileSync(`${EV}/test-data-ids.json`, JSON.stringify(created, null, 2));
function rec(id, status, notes) { (results[id] = results[id] || []).push({ status, notes }); console.log(id, status, JSON.stringify(notes)); fs.writeFileSync(`${EV}/results.json`, JSON.stringify(results, null, 2)); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, timeout = 15000, every = 150) { const t = Date.now(); while (Date.now() - t < timeout) { try { if (await fn()) return Date.now() - t; } catch {} await sleep(every); } return -1; }
const shot = (p, name, full = true) => p.screenshot({ path: `${EV}/${name}.png`, fullPage: full });
const DAY = 864e5;
const pgDay = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Europe/Podgorica" });

async function mkVenue(key, label, extra) {
  const r = await admin.from("venues").insert({ name: `test-ux-m7 ${label} ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 20 * DAY).toISOString(), ...extra }).select("id,name").single();
  if (r.error) throw r.error; created.venues[key] = r.data.id; saveIds(); return r.data;
}
async function mkUser(key, role, vid, opts = {}) {
  const email = opts.email || `test-ux-m7-${key}-${sfx}@example.invalid`;
  const c = await admin.auth.admin.createUser({ email, password: PW, email_confirm: true });
  if (c.error) throw c.error; created.users[key] = c.data.user.id; saveIds();
  const p = await admin.from("profiles").insert({ id: c.data.user.id, role, username: opts.username || `test_ux_m7_${key}_${sfx}`.slice(0, 30), venue_id: vid, display_name: opts.display || `test-ux-m7 ${key}` });
  if (p.error) throw p.error; return { email, id: c.data.user.id };
}
async function login(page, ident, pw = PW, expectOk = true) {
  await page.goto(BASE + "/prijava");
  await page.getByLabel("Korisničko ime ili email").fill(ident);
  await page.getByLabel("Lozinka").fill(pw);
  await page.getByRole("button", { name: "Prijavi se" }).click();
  if (expectOk) { await page.waitForURL((u) => !u.pathname.startsWith("/prijava"), { timeout: 30000 }); return true; }
  const ok = await waitFor(async () => !new URL(page.url()).pathname.startsWith("/prijava"), 6000);
  return ok >= 0;
}
async function mkTables(vid, n) { const out = []; for (let i = 1; i <= n; i++) out.push((await admin.from("tables").insert({ venue_id: vid, number: i, name: `Sto ${i}` }).select("id,token,name").single()).data); return out; }
async function seedOrder(vid, table, createdAt, items, final, finalAt) {
  const o = await admin.from("orders").insert({ venue_id: vid, table_id: table.id, table_name: table.name, device_token: "00000000-0000-4000-8000-0000000007aa", created_at: new Date(createdAt).toISOString() }).select("id").single();
  if (o.error) throw o.error;
  const it = await admin.from("order_items").insert(items.map(([name, qty, price]) => ({ order_id: o.data.id, name_snapshot: name, quantity: qty, price_snapshot: price || 2 })));
  if (it.error) throw it.error;
  if (final === "served") { const u = await admin.from("orders").update({ status: "served", served_at: new Date(finalAt).toISOString() }).eq("id", o.data.id); if (u.error) throw u.error; }
  if (final === "rejected") { const u = await admin.from("orders").update({ status: "rejected", rejected_at: new Date(finalAt).toISOString(), reject_reason: "test-ux-m7 nema" }).eq("id", o.data.id); if (u.error) throw u.error; }
  return o.data.id;
}
async function openGuest(page, token) { await page.goto("about:blank"); await page.goto(`${BASE}/m/${token}`); await page.getByTestId("guest-menu").waitFor({ timeout: 30000 }); }
async function guestOrder(page, token, product) {
  await openGuest(page, token);
  await waitFor(async () => { if (await page.getByTestId("category-back").isVisible()) return true; await page.getByTestId("guest-category").first().click({ timeout: 2000 }); await page.getByTestId("category-back").waitFor({ timeout: 2000 }); return true; }, 30000, 200);
  const p = page.locator('[data-testid="guest-product"]', { hasText: product });
  const ok = await waitFor(async () => { await p.getByTestId("product-add").click({ timeout: 2000 }); await sleep(300); return Number((await page.getByTestId("cart-count").textContent({ timeout: 1000 })) || 0) > 0; }, 20000, 300);
  if (ok < 0) throw new Error("add failed");
  await page.getByTestId("cart-button").click();
  await page.getByTestId("order-submit").click();
  await page.getByTestId("order-confirmation").waitFor({ timeout: 30000 });
  return page.getByTestId("order-confirmation").innerText();
}
const txt = async (p, id) => (await p.getByTestId(id).innerText()).replace(/\n/g, " | ");
const step = async (name, fn) => { try { await fn(); } catch (e) { rec(name, "ERROR", { error: String(e && e.stack || e).slice(0, 800) }); } };
const S = {};
async function setup(browser) {
  S.A = await mkVenue("A", "A");
  S.B = await mkVenue("B", "B");
  S.W = await mkVenue("W", "W", { trial_ends_at: new Date(Date.now() + 5 * DAY).toISOString() });
  S.X = await mkVenue("X", "X", { trial_ends_at: new Date(Date.now() - 3 * DAY).toISOString() });
  S.P = await mkVenue("P", "P");
  const catA = (await admin.from("categories").insert({ venue_id: S.A.id, name: "Pića", position: 1 }).select("id").single()).data.id;
  await admin.from("products").insert([{ venue_id: S.A.id, category_id: catA, name: "Burger", price: 5.5 }, { venue_id: S.A.id, category_id: catA, name: "Espresso", price: 1.5 }]);
  const catX = (await admin.from("categories").insert({ venue_id: S.X.id, name: "Pića", position: 1 }).select("id").single()).data.id;
  await admin.from("products").insert({ venue_id: S.X.id, category_id: catX, name: "Espresso", price: 1.5 });
  S.tA = await mkTables(S.A.id, 5);
  S.tX = await mkTables(S.X.id, 1);
  S.ownA = await mkUser("ownera", "owner", S.A.id);
  S.ownB = await mkUser("ownerb", "owner", S.B.id);
  S.ownW = await mkUser("ownerw", "owner", S.W.id);
  S.ownX = await mkUser("ownerx", "owner", S.X.id);
  S.sa = await mkUser("superadmin", "superadmin", null);
  S.bobName = `test_ux_m7_bob_${sfx}`;
  S.bob = await mkUser("staffbob", "staff", S.B.id, { email: `${S.bobName}@${STAFF_DOMAIN}`, username: S.bobName, display: S.bobName });
  S.marko = `test_ux_m7_mar_${sfx}`;
  S.staffMarko = await mkUser("staffmarko", "staff", S.A.id, { email: `${S.marko}@${STAFF_DOMAIN}`, username: S.marko, display: S.marko });
  rec("SETUP", "info", { venues: created.venues });
  S.ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  S.owner = await S.ctx.newPage();
  await login(S.owner, S.ownA.email);
}

async function staffPart(browser) {
  const owner = S.owner;
  await owner.goto(BASE + "/panel/zaposleni");
  await owner.getByTestId("staff-form").waitFor({ timeout: 30000 });
  const inputs = await owner.getByTestId("staff-form").locator("input").evaluateAll((els) => els.map((e) => ({ name: e.name, type: e.type })));
  await shot(owner, "AS-143-form-username-password-only");
  S.ana = `test_ux_m7_ana_${sfx}`;
  await owner.locator("#staff-username").fill(S.ana);
  await owner.locator("#staff-password").fill(PW);
  await owner.getByRole("button", { name: "Dodaj zaposlenog" }).click();
  const addedMs = await waitFor(async () => owner.getByTestId("staff-added").isVisible(), 20000);
  const prof = (await admin.from("profiles").select("id,role,venue_id").eq("username", S.ana).maybeSingle()).data;
  if (prof) { created.users.staffana = prof.id; saveIds(); }
  await shot(owner, "AS-143-staff-added");
  rec("AS-143", addedMs >= 0 && inputs.length === 2 && inputs.every((i) => ["username", "password"].includes(i.name)) && prof && prof.role === "staff" && prof.venue_id === S.A.id ? "PASS" : "FAIL", { inputs, addedMessage: addedMs >= 0 ? await txt(owner, "staff-added") : null, profile: prof && { role: prof.role, sameVenue: prof.venue_id === S.A.id } });
  await owner.reload(); await owner.getByTestId("staff-list").waitFor({ timeout: 20000 });
  const names = (await owner.getByTestId("staff-row").allInnerTexts()).map((r) => r.split("\n")[0]);
  await shot(owner, "AS-145-AS-148-staff-list");
  rec("AS-145", names.includes(S.ana) && names.includes(S.marko) ? "PASS" : "FAIL", { rows: names });
  rec("AS-148", !names.includes(S.bobName) ? "PASS" : "FAIL", { rows: names, otherVenueStaff: S.bobName });
  for (const [label, name] of [["sameVenue", S.ana], ["otherVenue", S.bobName]]) {
    await owner.locator("#staff-username").fill(name);
    await owner.locator("#staff-password").fill(PW);
    await owner.getByRole("button", { name: "Dodaj zaposlenog" }).click();
    const errMs = await waitFor(async () => (await owner.locator("#staff-username-error").isVisible()) || (await owner.getByTestId("staff-error").isVisible()), 20000);
    const msg = errMs >= 0 ? ((await owner.locator("#staff-username-error").isVisible()) ? await owner.locator("#staff-username-error").innerText() : await txt(owner, "staff-error")) : null;
    await shot(owner, `AS-144-taken-${label}`);
    const cnt = (await admin.from("profiles").select("id", { count: "exact", head: true }).eq("username", name)).count;
    rec("AS-144", msg && /zauzeto/i.test(msg) && cnt === 1 ? "PASS" : "FAIL", { case: label, username: name, message: msg, profilesWithName: cnt });
    await owner.reload(); await owner.getByTestId("staff-form").waitFor();
  }
  S.cAna = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const ana = await S.cAna.newPage();
  await login(ana, S.ana);
  await sleep(800);
  await shot(ana, "AS-033-staff-logged-in");
  rec("AS-033", new URL(ana.url()).pathname.startsWith("/osoblje") ? "PASS" : "FAIL", { loginWith: "username", landedOn: new URL(ana.url()).pathname });
  await owner.getByTestId("staff-row").filter({ hasText: S.ana }).getByRole("button", { name: "Nova lozinka" }).click();
  await owner.getByTestId("staff-password-form").waitFor();
  S.newPw = "Nova-Lozinka-456";
  await owner.locator("#staff-new-password").fill(S.newPw);
  await shot(owner, "AS-146-new-password-dialog");
  await owner.getByRole("button", { name: "Sačuvaj lozinku" }).click();
  const toastMs = await waitFor(async () => (await owner.getByText("Nova lozinka je postavljena.").count()) > 0 || (await owner.getByText("Lozinka je promijenjena").count()) > 0, 20000);
  await shot(owner, "AS-146-password-saved");
  const c2 = await browser.newContext(); const p2 = await c2.newPage();
  const oldOk = await login(p2, S.ana, PW, false);
  const oldErr = await p2.getByRole("alert").allInnerTexts().catch(() => []);
  await shot(p2, "AS-146-old-password-rejected");
  const newOk = await login(p2, S.ana, S.newPw, false);
  await shot(p2, "AS-146-new-password-works");
  await ana.goto(BASE + "/osoblje"); await sleep(1500);
  const anaAfterPw = new URL(ana.url()).pathname;
  rec("AS-146", toastMs >= 0 && !oldOk && newOk ? "PASS" : "FAIL", { toastSeen: toastMs >= 0, oldPasswordLogin: oldOk, oldPasswordError: oldErr, newPasswordLogin: newOk, newLandedOn: new URL(p2.url()).pathname, oldSessionAfterPwChange: anaAfterPw });
  await p2.goto(BASE + "/osoblje"); await sleep(800);
  const beforeRm = new URL(p2.url()).pathname;
  await owner.getByTestId("staff-row").filter({ hasText: S.ana }).getByRole("button", { name: "Ukloni" }).click();
  await owner.getByRole("button", { name: "Ukloni zaposlenog" }).click();
  const rmMs = await waitFor(async () => (await owner.getByText("Zaposleni je uklonjen.").count()) > 0, 20000);
  await sleep(1000);
  await owner.reload(); await owner.getByTestId("staff-section").waitFor();
  const rowsAfter = (await owner.getByTestId("staff-row").allInnerTexts()).map((r) => r.split("\n")[0]);
  await shot(owner, "AS-147-removed-list");
  await p2.goto(BASE + "/osoblje"); await sleep(2000);
  const liveAfter = new URL(p2.url()).pathname;
  await shot(p2, "AS-147-live-session-after-removal");
  const c3 = await browser.newContext(); const p3 = await c3.newPage();
  const loginAfter = await login(p3, S.ana, S.newPw, false);
  await shot(p3, "AS-147-login-refused");
  const authGone = !!(await admin.auth.admin.getUserById(created.users.staffana)).error;
  if (authGone) { delete created.users.staffana; saveIds(); }
  rec("AS-147", rmMs >= 0 && !rowsAfter.includes(S.ana) && !loginAfter && !liveAfter.startsWith("/osoblje") ? "PASS" : "FAIL", { removedToast: rmMs >= 0, listAfter: rowsAfter, liveSessionBefore: beforeRm, liveSessionAfterRemoval: liveAfter, loginAfterRemoval: loginAfter, authUserDeleted: authGone });
  await c2.close(); await c3.close();
}
async function settingsPart(browser) {
  const owner = S.owner;
  await owner.goto(BASE + "/panel/podesavanja");
  await owner.getByTestId("venue-settings-form").waitFor({ timeout: 30000 });
  await shot(owner, "AS-155-settings-before");
  S.newName = `test-ux-m7 A preimenovan ${sfx}`;
  await owner.locator("#venue-name").fill(S.newName);
  await owner.locator("#venue-color").fill("#aa3300");
  await owner.getByRole("button", { name: "Sačuvaj", exact: true }).click();
  const savedMs = await waitFor(async () => (await owner.getByText("Podešavanja su sačuvana.").count()) > 0, 20000);
  await shot(owner, "AS-155-AS-157-saved");
  const vrow = (await admin.from("venues").select("name,brand_color,logo_url").eq("id", S.A.id).single()).data;
  const lp = await S.ctx.newPage();
  await lp.setContent('<div id="l" style="width:160px;height:80px;background:linear-gradient(90deg,#aa3300,#ffcc00);display:flex;align-items:center;justify-content:center;font:bold 28px sans-serif;color:#fff">LOGO</div>');
  await lp.locator("#l").screenshot({ path: `${EV}/test-logo.png` }); await lp.close();
  await owner.locator("#venue-logo").setInputFiles(`${EV}/test-logo.png`);
  const logoMs = await waitFor(async () => owner.getByTestId("logo-current").isVisible(), 30000);
  await sleep(1000);
  const logoLoaded = await owner.getByTestId("logo-current").evaluate((i) => i.complete && i.naturalWidth > 0).catch(() => false);
  await shot(owner, "AS-156-logo-set");
  await owner.reload(); await owner.getByTestId("venue-settings-form").waitFor();
  const nameAfterReload = await owner.locator("#venue-name").inputValue();
  const logoAfterReload = await owner.getByTestId("logo-current").isVisible().catch(() => false);
  const vrow2 = (await admin.from("venues").select("name,brand_color,logo_url").eq("id", S.A.id).single()).data;
  const gctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const g = await gctx.newPage();
  await openGuest(g, S.tA[0].token); await sleep(1500);
  const gName = await g.getByTestId("venue-name").innerText();
  const gLogo = await g.getByTestId("venue-logo").evaluate((i) => ({ ok: i.complete && i.naturalWidth > 0, src: i.getAttribute("src").replace(/\?.*$/, "").replace(/^https:\/\/[^/]+/, "<supabase>") })).catch((e) => ({ ok: false, err: String(e).slice(0, 200) }));
  const gColor = await g.evaluate(() => { const bar = document.querySelector('[data-testid="brand-color-bar"]'); const el = document.querySelector('[style*="--brand-color"]'); return { bar: bar ? getComputedStyle(bar).backgroundColor : null, varVal: el ? el.style.getPropertyValue("--brand-color") : null }; });
  const btnBg = await g.evaluate(() => [...document.querySelectorAll("button, a")].map((x) => getComputedStyle(x).backgroundColor).filter((c) => c === "rgb(170, 51, 0)").length);
  await shot(g, "AS-155-AS-156-AS-157-guest-menu");
  rec("AS-155", savedMs >= 0 && vrow.name === S.newName && nameAfterReload === S.newName && gName === S.newName ? "PASS" : "FAIL", { saved: savedMs >= 0, dbName: vrow.name, afterReload: nameAfterReload, guestHeader: gName });
  rec("AS-156", logoMs >= 0 && logoLoaded && logoAfterReload && gLogo.ok ? "PASS" : "FAIL", { panelLogoShown: logoMs >= 0, panelLogoLoaded: logoLoaded, afterReload: logoAfterReload, dbLogoPath: vrow2.logo_url, guestLogo: gLogo });
  rec("AS-157", vrow.brand_color && vrow.brand_color.toLowerCase() === "#aa3300" && gColor.bar === "rgb(170, 51, 0)" ? "PASS" : "FAIL", { dbColor: vrow.brand_color, guest: gColor, guestButtonsLinksWithBrandBg: btnBg });
  await gctx.close();
}

async function pdfPart() {
  const owner = S.owner;
  await owner.goto(BASE + "/panel/stolovi");
  await owner.getByTestId("qr-pdf-download").waitFor({ timeout: 30000 });
  const [dl] = await Promise.all([owner.waitForEvent("download", { timeout: 60000 }), owner.getByTestId("qr-pdf-download").click()]);
  const pdfPath = `${EV}/AS-184-AS-185-qr-cards.pdf`;
  await dl.saveAs(pdfPath);
  await sleep(500);
  const notice = await owner.getByTestId("qr-pdf-logo-notice").isVisible().catch(() => false);
  await shot(owner, "AS-184-download-ui");
  const { PDFDocument, PDFName, PDFRawStream, decodePDFRawStream, PDFArray } = req("pdf-lib");
  const doc = await PDFDocument.load(fs.readFileSync(pdfPath));
  const pages = doc.getPages().map((pg) => {
    const { width, height } = pg.getSize();
    const c = pg.node.Contents(); const streams = c instanceof PDFArray ? c.asArray().map((r) => doc.context.lookup(r)) : [c];
    const content = streams.map((s) => Buffer.from(s instanceof PDFRawStream ? decodePDFRawStream(s).decode() : s.getContents()).toString("latin1")).join("\n");
    return { width: Math.round(width), height: Math.round(height), imageDraws: (content.match(/\/\S+ Do/g) || []).length, cardBorders: (content.match(/0\.75 w/g) || []).length };
  });
  rec("AS-184", pages.length === 2 && pages[0].width === 595 && pages[0].height === 842 && pages[0].cardBorders === 4 && pages[1].cardBorders === 1 ? "PASS" : "FAIL", { tables: S.tA.length, pages: pages.map((p) => ({ size: `${p.width}x${p.height}pt`, cardBorders: p.cardBorders })) });
  rec("AS-185", pages[0].imageDraws === 4 && pages[1].imageDraws === 1 && !notice ? "PASS" : "FAIL", { logoDrawsPerPage: pages.map((p) => p.imageDraws), logoMissingNotice: notice });
}

async function trialPart(browser) {
  const owner = S.owner;
  await owner.goto(BASE + "/panel"); await owner.getByTestId("trial-banner").waitFor({ timeout: 30000 });
  const a = { state: await owner.getByTestId("trial-banner").getAttribute("data-state"), text: await txt(owner, "trial-banner"), warn: await owner.getByTestId("trial-warning").isVisible().catch(() => false) };
  await shot(owner, "AS-158-trial-days-left", false);
  rec("AS-158", /\b(20|19)\b/.test(a.text) && a.state === "running" && !a.warn ? "PASS" : "FAIL", { trialEndsIn: "20 days", ...a });
  const cw = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const w = await cw.newPage();
  await login(w, S.ownW.email); await w.goto(BASE + "/panel/statistika"); await w.getByTestId("trial-banner").waitFor({ timeout: 30000 });
  const b = { state: await w.getByTestId("trial-banner").getAttribute("data-state"), text: await txt(w, "trial-banner"), warn: await w.getByTestId("trial-warning").isVisible().catch(() => false) };
  await shot(w, "AS-159-trial-warning-5-days", false);
  await admin.from("venues").update({ trial_ends_at: new Date(Date.now() + 7 * DAY - 3600e3).toISOString() }).eq("id", S.W.id);
  await w.reload(); await w.getByTestId("trial-banner").waitFor();
  const b7 = { state: await w.getByTestId("trial-banner").getAttribute("data-state"), text: await txt(w, "trial-banner") };
  await shot(w, "AS-159-trial-warning-7-days", false);
  await admin.from("venues").update({ trial_ends_at: new Date(Date.now() + 9 * DAY - 3600e3).toISOString() }).eq("id", S.W.id);
  await w.reload(); await w.getByTestId("trial-banner").waitFor();
  const b9 = { state: await w.getByTestId("trial-banner").getAttribute("data-state"), text: await txt(w, "trial-banner") };
  await shot(w, "AS-159-no-warning-9-days", false);
  await admin.from("venues").update({ trial_ends_at: new Date(Date.now() + 5 * DAY).toISOString() }).eq("id", S.W.id);
  rec("AS-159", b.warn && b.state === "warning" && b7.state === "warning" && b9.state === "running" ? "PASS" : "FAIL", { fiveDays: b, sevenDays: b7, nineDays: b9 });
  await cw.close();
  const cx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const x = await cx.newPage();
  await login(x, S.ownX.email); await sleep(800);
  const landed = new URL(x.url()).pathname;
  await x.goto(BASE + "/panel/porudzbine"); await sleep(1500);
  const ordersPath = new URL(x.url()).pathname;
  const banner = await x.getByTestId("trial-banner").getAttribute("data-state").catch(() => null);
  const bannerText = await x.getByTestId("trial-banner").innerText().catch(() => null);
  const gc = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const gx = await gc.newPage();
  const conf = await guestOrder(gx, S.tX[0].token, "Espresso");
  await shot(gx, "AS-160-guest-order-expired-trial");
  const cardMs = await waitFor(async () => (await x.getByTestId("order-card").count()) > 0, 20000);
  await shot(x, "AS-160-owner-sees-order-expired-trial");
  const vx = (await admin.from("venues").select("status,trial_ends_at").eq("id", S.X.id).single()).data;
  const cron = (await admin.rpc("cron_job_schedules")).data;
  rec("AS-160", landed.startsWith("/panel") && ordersPath.startsWith("/panel/porudzbine") && banner === "expired" && /#\d+/.test(conf) && cardMs >= 0 && vx.status === "trial" ? "PASS" : "FAIL", { trialEndedDaysAgo: 3, ownerLanded: landed, ordersPage: ordersPath, banner, bannerText, guestConfirmation: conf.replace(/\n/g, " | "), ownerSawOrderCard: cardMs >= 0, venueStatusAfter: vx.status, cronJobs: cron && cron.map((c) => c.jobname) });
  await gc.close(); await cx.close();
}
const P = Array.from({ length: 12 }, (_, i) => [`test Proizvod ${String(i + 1).padStart(2, "0")}`, 12 - i]);
async function seed() {
  const now = Date.now(); const tA = S.tA[1]; S.seed = {};
  S.seed.nov1 = await seedOrder(S.A.id, tA, "2026-11-20T09:00:00Z", [["test Kafa Nov", 4]], "served", "2026-11-20T09:12:00Z");
  S.seed.nov2 = await seedOrder(S.A.id, tA, "2026-11-20T10:00:00Z", [["test Kafa Nov", 3], ["test Čaj Nov", 3]], "served", "2026-11-20T10:12:00Z");
  for (let i = 0; i < 3; i++) S.seed["d13_" + i] = await seedOrder(S.A.id, tA, `2026-12-13T1${i}:00:00Z`, [["test Pizza Dec13", 5]], "served", `2026-12-13T1${i}:20:00Z`);
  S.seed.d21 = await seedOrder(S.A.id, tA, "2026-12-21T12:00:00Z", [["test Sok Dec21", 2]], "served", "2026-12-21T12:10:00Z");
  S.seed.t1 = await seedOrder(S.A.id, tA, now - 6 * 60e3, P, "served", now);
  S.seed.t2 = await seedOrder(S.A.id, tA, now - 4 * 60e3, [["test Espresso", 2]], "served", now);
  S.seed.t3 = await seedOrder(S.A.id, tA, now - 30 * 60e3, [["test Odbijeni Specijal", 20]], "rejected", now);
  S.seed.t4 = await seedOrder(S.A.id, tA, now - 2 * 60e3, [["test Sok", 1]], null);
  rec("SEED", "info", { today: pgDay(now), seeded: Object.keys(S.seed) });
}
const readStats = async (p, pre = "stats") => {
  const o = {};
  for (const k of ["today", "week", "month"]) { o[`count_${k}`] = await p.getByTestId(`${pre}-count-${k}`).locator("dd").innerText(); o[`serve_${k}`] = await p.getByTestId(`${pre}-serve-${k}`).locator("dd").innerText(); }
  o.best = (await p.getByTestId(`${pre}-best-list`).isVisible().catch(() => false)) ? (await p.getByTestId(`${pre}-best-list`).locator("li").allInnerTexts()).map((s) => s.replace(/\s+/g, " ").trim()) : "empty";
  return o;
};
const bars = async (p) => p.getByTestId("stats-bar").evaluateAll((els) => els.map((e) => `${e.dataset.start}:${e.dataset.orders}`));
const dbServe = async (fromDay, toDay) => { const r = (await admin.from("daily_venue_stats").select("day,served_count,serve_seconds_sum,orders_count").eq("venue_id", S.A.id).gte("day", fromDay).lte("day", toDay)).data; const sc = r.reduce((a, x) => a + x.served_count, 0); const ss = r.reduce((a, x) => a + Number(x.serve_seconds_sum), 0); return { orders: r.reduce((a, x) => a + x.orders_count, 0), served: sc, avgMin: sc ? Math.round(ss / sc / 6) / 10 : null }; };
const num = (s) => Number((String(s).match(/(\d+)(?!.*\d)/) || [])[1]);
const sv = (s) => { const m = String(s).match(/([\d.,]+)\s*min/); return m ? Number(m[1].replace(",", ".")) : null; };

async function livePart(browser) {
  const owner = S.owner;
  await owner.goto(BASE + "/panel"); await owner.getByTestId("home-summary").waitFor({ timeout: 30000 });
  const h0 = { today: await txt(owner, "home-today"), active: await txt(owner, "home-active"), serve: await txt(owner, "home-serve") };
  await shot(owner, "AS-154-home-before-live-order", false);
  const gc = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const g = await gc.newPage();
  const conf = await guestOrder(g, S.tA[0].token, "Burger");
  S.liveOrder = (await admin.from("orders").select("id,created_at").eq("venue_id", S.A.id).eq("table_id", S.tA[0].id).order("created_at", { ascending: false }).limit(1).single()).data;
  await owner.reload(); await owner.getByTestId("home-summary").waitFor();
  const h1 = { today: await txt(owner, "home-today"), active: await txt(owner, "home-active"), serve: await txt(owner, "home-serve") };
  await shot(owner, "AS-154-home-after-live-order", false);
  const cs = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const st = await cs.newPage();
  await login(st, S.marko);
  await st.goto(BASE + "/osoblje");
  const card = st.getByTestId("order-card").filter({ hasText: "Burger" });
  await card.waitFor({ timeout: 30000 });
  await card.getByTestId("order-accept").click();
  await waitFor(async () => (await admin.from("orders").select("status").eq("id", S.liveOrder.id).single()).data.status === "accepted", 15000);
  for (let i = 0; i < 3; i++) {
    const before = (await admin.from("orders").select("status").eq("id", S.liveOrder.id).single()).data.status;
    await card.getByTestId("order-advance").waitFor({ timeout: 20000 });
    await card.getByTestId("order-advance").click();
    await waitFor(async () => (await admin.from("orders").select("status").eq("id", S.liveOrder.id).single()).data.status !== before, 15000);
  }
  const served = await waitFor(async () => (await admin.from("orders").select("status").eq("id", S.liveOrder.id).single()).data.status === "served", 20000);
  await shot(st, "AS-151-staff-served");
  await cs.close(); await gc.close();
  await owner.reload(); await owner.getByTestId("home-summary").waitFor();
  const h2 = { today: await txt(owner, "home-today"), active: await txt(owner, "home-active"), serve: await txt(owner, "home-serve") };
  await shot(owner, "AS-154-home-after-served", false);
  const today = pgDay(Date.now());
  const exp = await dbServe(today, today);
  const activeDb = (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", S.A.id).in("status", ["pending", "accepted", "preparing", "ready"])).count;
  rec("AS-154", num(h1.today) === num(h0.today) + 1 && num(h1.active) === num(h0.active) + 1 && num(h2.active) === num(h1.active) - 1 && num(h2.today) === exp.orders && num(h2.active) === activeDb && sv(h2.serve) === exp.avgMin ? "PASS" : "FAIL", { before: h0, afterGuestOrder: h1, afterServed: h2, expectedFromDailyStats: { todayOrders: exp.orders, active: activeDb, avgServeMin: exp.avgMin }, guestConfirmation: conf.replace(/\n/g, " | "), liveServed: served >= 0 });
}
async function ownerStats(label) {
  const owner = S.owner; const out = {};
  for (const per of ["today", "7d", "month", "prev_month"]) {
    await owner.goto(`${BASE}/panel/statistika?period=${per}&chart=week`); await owner.getByTestId("stats-section").waitFor({ timeout: 30000 });
    out[per] = await readStats(owner);
    if (per === "7d") { out.weekBars = await bars(owner); await shot(owner, `AS-149-AS-150-AS-151-stats-7d-${label}`); }
    else await shot(owner, `AS-186-stats-${per}-${label}`);
  }
  await owner.goto(`${BASE}/panel/statistika?period=7d&chart=month`); await owner.getByTestId("stats-section").waitFor();
  out.monthBars = await bars(owner); await shot(owner, `AS-153-stats-monthly-chart-${label}`);
  out.periodLinks = await owner.locator('[data-testid^="stats-period-"]').allInnerTexts();
  return out;
}
async function statsPart() {
  const today = pgDay(Date.now());
  const s1 = S.statsBefore = await ownerStats("before-retention");
  rec("STATS-before", "info", s1);
  const t = Date.parse(today + "T00:00:00Z"); const weekStart = new Date(t - ((new Date(t).getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
  const e = { today: await dbServe(today, today), week: await dbServe(weekStart, today), month: await dbServe(today.slice(0, 8) + "01", today) };
  rec("AS-149", Number(s1.today.count_today) === 4 && Number(s1.today.count_week) === 5 && Number(s1.today.count_month) === 8 ? "PASS" : "FAIL", { ui: { today: s1.today.count_today, week: s1.today.count_week, month: s1.today.count_month }, expected: { today: 4, week: 5, month: 8 }, dailyStatsTable: { today: e.today.orders, week: e.week.orders, month: e.month.orders }, note: "today = 2 seeded served + 1 pending + 1 live guest order (served via staff UI); 1 rejected excluded; week adds 1 order from Mon Dec 21; month adds 3 orders from Dec 13" });
  const best7 = s1["7d"].best;
  const expect7 = P.slice(0, 10);
  rec("AS-150", Array.isArray(best7) && best7.length === 10 && expect7.every(([n, q], i) => best7[i].includes(n) && best7[i].includes(String(q))) && !/Specijal|Proizvod 11|Proizvod 12/.test(JSON.stringify(best7)) ? "PASS" : "FAIL", { shown7d: best7, expectedOrder: expect7.map(([n, q]) => `${n} ${q}`) });
  rec("AS-151", sv(s1.today.serve_today) === e.today.avgMin && sv(s1.today.serve_week) === e.week.avgMin && sv(s1.today.serve_month) === e.month.avgMin ? "PASS" : "FAIL", { ui: { today: s1.today.serve_today, week: s1.today.serve_week, month: s1.today.serve_month }, expectedFromServedOrders: { today: e.today.avgMin, week: e.week.avgMin, month: e.month.avgMin } });
  const raw = (await admin.from("orders").select("created_at,served_at").eq("venue_id", S.A.id).eq("status", "served").gte("served_at", new Date(Date.now() - 3 * 3600e3).toISOString())).data;
  const secs = raw.reduce((a, o) => a + (Date.parse(o.served_at) - Date.parse(o.created_at)) / 1000, 0);
  const rawAvg = Math.round(secs / raw.length / 6) / 10, withRej = Math.round((secs + 1800) / (raw.length + 1) / 6) / 10;
  rec("AS-152", sv(s1.today.serve_today) === rawAvg && !JSON.stringify([s1.today.best, best7, s1.month.best]).includes("Specijal") ? "PASS" : "FAIL", { uiAvgToday: s1.today.serve_today, servedOnlyAvgMin: rawAvg, avgIfRejectedWereCounted: withRej, rejectedOrder: "test Odbijeni Specijal x20 (would be #1 if counted)", inAnyBestList: JSON.stringify([s1.today.best, best7, s1.month.best]).includes("Specijal") });
  rec("AS-186", s1.periodLinks.join("|") === "Danas|Posljednjih 7 dana|Ovaj mjesec|Prošli mjesec" && JSON.stringify(s1.prev_month.best).includes("test Kafa Nov") && !JSON.stringify(s1.prev_month.best).includes("Proizvod") && JSON.stringify(s1.month.best).includes("Pizza Dec13") && !JSON.stringify(best7).includes("Pizza") && !JSON.stringify(s1.today.best).includes("Sok Dec21") && JSON.stringify(best7).includes("Proizvod 01") ? "PASS" : "FAIL", { periods: s1.periodLinks, today: s1.today.best, last7: best7, month: s1.month.best, prevMonth: s1.prev_month.best });
  const cut = () => new Date(Date.now() - 7 * DAY).toISOString();
  const oldBefore = (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", S.A.id).lt("created_at", cut())).count;
  const otherOld = (await admin.from("orders").select("id").lt("created_at", cut()).neq("venue_id", S.A.id)).data.length;
  const del = otherOld === 0 ? await admin.rpc("delete_old_orders") : { error: { message: "skipped: non-test old orders exist" } };
  const oldAfter = (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", S.A.id).lt("created_at", cut())).count;
  const recentAfter = (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", S.A.id).gte("created_at", cut())).count;
  const itemsLeft = (await admin.from("order_items").select("id", { count: "exact", head: true }).in("order_id", [S.seed.nov1, S.seed.nov2, S.seed.d13_0, S.seed.d13_1, S.seed.d13_2])).count;
  const cron = (await admin.rpc("cron_job_schedules")).data;
  rec("AS-141", !del.error && oldBefore === 5 && oldAfter === 0 && itemsLeft === 0 && recentAfter >= 5 ? "PASS" : "FAIL", { olderThan7dBefore: oldBefore, nonTestOldOrdersOnPlatform: otherOld, retentionResult: del.data || del.error, olderThan7dAfter: oldAfter, itemsOfDeletedOrdersLeft: itemsLeft, recentOrdersKept: recentAfter, cronJob: cron && cron.find((c) => c.jobname === "delete-old-orders") });
  const s2 = S.statsAfter = await ownerStats("after-retention");
  rec("STATS-after", "info", s2);
  const strip = (s) => JSON.stringify({ ...s, periodLinks: 0 });
  rec("AS-142", strip(s1) === strip(s2) && oldAfter === 0 ? "PASS" : "FAIL", { identicalBeforeAndAfterDeletion: strip(s1) === strip(s2), prevMonthAfter: s2.prev_month.best, monthAfter: s2.month.best, weekBarsAfter: s2.weekBars });
  const wb = s2.weekBars, mb = s2.monthBars;
  rec("AS-153", wb.length === 12 && wb.includes("2026-12-07:3") && wb.includes("2026-11-16:2") && wb.includes("2026-12-21:5") && mb.includes("2026-11-01:2") && mb.includes("2026-12-01:8") ? "PASS" : "FAIL", { weeklyBars: wb, monthlyBars: mb, note: "orders of Nov 20 and Dec 13 were deleted (older than 7 days) before this read" });
}
async function adminPart(browser) {
  const ca = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const a = await ca.newPage();
  await login(a, S.sa.email);
  await a.goto(BASE + "/admin"); await a.getByTestId("global-stats").waitFor({ timeout: 30000 });
  const allStatus = await a.locator('[data-testid^="global-stats-status-"]').evaluateAll((els) => els.map((e) => e.dataset.testid.replace("global-stats-status-", "") + "=" + e.querySelector("dd").textContent));
  const uiOrders = await a.getByTestId("global-stats-orders").innerText();
  const vs = (await admin.from("venues").select("status")).data; const byS = {}; vs.forEach((v) => (byS[v.status] = (byS[v.status] || 0) + 1));
  const st = (await admin.from("daily_venue_stats").select("orders_count").range(0, 9999)).data; const tot = st.reduce((x, r) => x + r.orders_count, 0);
  await a.getByTestId("global-stats").screenshot({ path: `${EV}/AS-052-global-stats.png` });
  rec("AS-052", Object.entries(byS).every(([k, v]) => allStatus.includes(`${k}=${v}`)) && uiOrders.includes(String(tot)) ? "PASS" : "FAIL", { ui: allStatus, uiOrders: uiOrders.replace(/\n/g, " | "), db: { venuesByStatus: byS, ordersTotalNoRejected: tot } });
  await a.goto(`${BASE}/admin/lokali/${S.A.id}?period=7d`); await a.getByTestId("admin-venue-stats").waitFor({ timeout: 30000 });
  const ad = await readStats(a, "admin-stats");
  await shot(a, "AS-051-admin-venue-stats-7d");
  await a.goto(`${BASE}/admin/lokali/${S.A.id}?period=prev_month`); await a.getByTestId("admin-venue-stats").waitFor();
  const adPrev = await readStats(a, "admin-stats");
  await shot(a, "AS-051-admin-venue-stats-prev-month");
  const o = S.statsAfter || S.statsBefore;
  rec("AS-051", o && ad.count_today === o["7d"].count_today && ad.count_week === o["7d"].count_week && ad.count_month === o["7d"].count_month && ad.serve_today === o["7d"].serve_today && JSON.stringify(ad.best) === JSON.stringify(o["7d"].best) && JSON.stringify(adPrev.best) === JSON.stringify(o.prev_month.best) ? "PASS" : "FAIL", { admin7d: ad, adminPrevMonthBest: adPrev.best, ownerView7d: o && o["7d"] });
  await a.goto(`${BASE}/admin?q=${encodeURIComponent(S.P.name)}`);
  const card = a.getByTestId("venue-card").filter({ hasText: S.P.name });
  await card.waitFor({ timeout: 30000 });
  await card.getByTestId("venue-plan-actions").getByRole("button").nth(1).click();
  await a.getByTestId("paid-dialog").waitFor();
  S.paidDate = pgDay(Date.now() + 5 * DAY);
  await a.locator(`#paid-until-${S.P.id}`).fill(S.paidDate);
  await a.getByTestId("paid-dialog").screenshot({ path: `${EV}/AS-187-paid-dialog.png` });
  await a.getByTestId("paid-dialog").getByRole("button").last().click();
  const doneMs = await waitFor(async () => !(await a.getByTestId("paid-dialog").isVisible()), 20000);
  await sleep(1000);
  await a.goto(`${BASE}/admin?q=${encodeURIComponent(S.P.name)}`);
  const card2 = a.getByTestId("venue-card").filter({ hasText: S.P.name }); await card2.waitFor({ timeout: 30000 });
  const paidText = await card2.getByTestId("venue-paid-until").innerText().catch(() => null);
  const statusText = await card2.getByTestId("venue-status").innerText().catch(() => null);
  await card2.screenshot({ path: `${EV}/AS-187-card-paid-until.png` });
  const pdb = (await admin.from("venues").select("status,paid_until").eq("id", S.P.id).single()).data;
  const [y, m, d] = S.paidDate.split("-");
  rec("AS-187", doneMs >= 0 && pdb.status === "active" && pdb.paid_until === S.paidDate && !!paidText && paidText.includes(y) && (paidText.includes(`${Number(d)}.`) || paidText.includes(d)) ? "PASS" : "FAIL", { chosenDate: S.paidDate, cardStatus: statusText, cardPaidUntil: paidText, db: pdb });
  await a.goto(BASE + "/admin"); await a.getByTestId("trial-expiring").waitFor({ timeout: 30000 });
  const items = await a.getByTestId("trial-expiring-item").allInnerTexts();
  const pItem = items.find((t) => t.includes(S.P.name)); const wItem = items.find((t) => t.includes(S.W.name)); const aListed = items.some((t) => t.includes(S.newName || "test-ux-m7 A "));
  await a.getByTestId("trial-expiring").screenshot({ path: `${EV}/AS-188-expiring-list.png` });
  await admin.from("venues").update({ paid_until: pgDay(Date.now() + 30 * DAY) }).eq("id", S.P.id);
  await a.reload(); await a.getByTestId("trial-expiring").waitFor();
  const items30 = await a.getByTestId("trial-expiring-item").allInnerTexts();
  await a.getByTestId("trial-expiring").screenshot({ path: `${EV}/AS-188-control-paid-plus-30-not-listed.png` });
  await admin.from("venues").update({ paid_until: S.paidDate }).eq("id", S.P.id);
  rec("AS-188", !!pItem && !items30.some((t) => t.includes(S.P.name)) ? "PASS" : "FAIL", { paidVenueItem: pItem && pItem.replace(/\n/g, " | "), trialVenueW5days: wItem && wItem.replace(/\n/g, " | "), venueA20daysListed: aListed, paidPlus30Listed: items30.some((t) => t.includes(S.P.name)) });
  await ca.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await setup(browser);
    await step("STAFF", () => staffPart(browser));
    await step("SETTINGS", () => settingsPart(browser));
    await step("PDF", () => pdfPart());
    await step("TRIAL", () => trialPart(browser));
    await step("SEED", () => seed());
    await step("LIVE", () => livePart(browser));
    await step("STATS", () => statsPart());
    await step("ADMIN", () => adminPart(browser));
  } catch (e) { rec("FATAL", "ERROR", { error: String(e && e.stack || e).slice(0, 1500) }); }
  finally { await browser.close().catch(() => {}); saveIds(); console.log("DONE"); }
})();
