// Recheck AS-187/AS-188: main run clicked the dialog's X (last button) instead of "Sačuvaj".
const ROOT = "C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy";
const { createRequire } = require("node:module");
const req = createRequire(ROOT + "/package.json");
req("@next/env").loadEnvConfig(ROOT);
const { chromium } = req("@playwright/test");
const { createClient } = req("@supabase/supabase-js");
const fs = require("node:fs");
const EV = ROOT + "/missions/20261212-224210/milestones/M7-ux-evidence";
const BASE = "http://localhost:3000";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const ids = JSON.parse(fs.readFileSync(`${EV}/test-data-ids.json`, "utf8"));
const out = {};
const rec = (k, s, n) => { out[k] = { status: s, notes: n }; console.log(k, s, JSON.stringify(n)); fs.writeFileSync(`${EV}/results-recheck-paid.json`, JSON.stringify(out, null, 2)); };
const pgDay = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Europe/Podgorica" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const P = (await admin.from("venues").select("id,name,status,paid_until").eq("id", ids.venues.P).single()).data;
  const W = (await admin.from("venues").select("name").eq("id", ids.venues.W).single()).data;
  const b = await chromium.launch();
  try {
    const a = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    await a.goto(BASE + "/prijava");
    await a.getByLabel("Korisničko ime ili email").fill(`test-ux-m7-superadmin-${ids.sfx}@example.invalid`);
    await a.getByLabel("Lozinka").fill("Lozinka-123");
    await a.getByRole("button", { name: "Prijavi se" }).click();
    await a.waitForURL((u) => !u.pathname.startsWith("/prijava"), { timeout: 30000 });
    await a.goto(`${BASE}/admin?q=${encodeURIComponent(P.name)}`);
    const card = a.getByTestId("venue-card").filter({ hasText: P.name });
    await card.waitFor({ timeout: 30000 });
    const before = { status: await card.getByTestId("venue-status").innerText(), paid: await card.getByTestId("venue-paid-until").count() };
    await card.getByRole("button", { name: "Označi kao plaćen" }).click().catch(async () => card.getByTestId("venue-plan-actions").getByRole("button").nth(1).click());
    const dlg = a.getByTestId("paid-dialog"); await dlg.waitFor();
    const paidDate = pgDay(Date.now() + 5 * 864e5);
    await a.locator(`#paid-until-${P.id}`).fill(paidDate);
    await dlg.getByRole("button", { name: "Sačuvaj" }).click();
    await dlg.waitFor({ state: "hidden", timeout: 20000 });
    await sleep(800);
    await a.screenshot({ path: `${EV}/AS-187-recheck-after-save.png` });
    await a.goto(`${BASE}/admin?q=${encodeURIComponent(P.name)}`);
    const card2 = a.getByTestId("venue-card").filter({ hasText: P.name }); await card2.waitFor({ timeout: 30000 });
    const after = { status: await card2.getByTestId("venue-status").innerText(), paid: await card2.getByTestId("venue-paid-until").innerText().catch(() => null) };
    await card2.screenshot({ path: `${EV}/AS-187-recheck-card-paid-until.png` });
    const db = (await admin.from("venues").select("status,paid_until").eq("id", P.id).single()).data;
    rec("AS-187", db.status === "active" && db.paid_until === paidDate && after.paid && after.paid.includes("2026") && after.paid.includes("27") ? "PASS" : "FAIL", { chosen: paidDate, cardBefore: before, cardAfter: after, db });
    await a.goto(BASE + "/admin"); await a.getByTestId("trial-expiring").waitFor({ timeout: 30000 });
    const items = (await a.getByTestId("trial-expiring-item").allInnerTexts()).map((t) => t.replace(/\n/g, " | "));
    await a.getByTestId("trial-expiring").screenshot({ path: `${EV}/AS-188-recheck-expiring-list.png` });
    await admin.from("venues").update({ paid_until: pgDay(Date.now() + 30 * 864e5) }).eq("id", P.id);
    await a.reload(); await a.getByTestId("trial-expiring").waitFor();
    const items30 = (await a.getByTestId("trial-expiring-item").allInnerTexts()).map((t) => t.replace(/\n/g, " | "));
    await a.getByTestId("trial-expiring").screenshot({ path: `${EV}/AS-188-recheck-control-plus30.png` });
    await admin.from("venues").update({ paid_until: paidDate }).eq("id", P.id);
    const pItem = items.find((t) => t.includes(P.name));
    rec("AS-188", !!pItem && !items30.some((t) => t.includes(P.name)) ? "PASS" : "FAIL", { paidItem: pItem, trialW: items.find((t) => t.includes(W.name)), listedWhenPaidPlus30: items30.some((t) => t.includes(P.name)), listSize: items.length });
  } catch (e) { rec("ERROR", "ERROR", String(e.stack).slice(0, 800)); }
  finally { await b.close(); }
})();
