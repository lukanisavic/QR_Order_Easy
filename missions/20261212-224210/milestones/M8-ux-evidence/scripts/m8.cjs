const ROOT = "C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy";
const { createRequire } = require("node:module");
const req = createRequire(ROOT + "/package.json");
req("@next/env").loadEnvConfig(ROOT);
const { createClient } = req("@supabase/supabase-js");
const { chromium } = req("@playwright/test");
const fs = require("node:fs");
const crypto = require("node:crypto");
const EV = ROOT + "/missions/20261212-224210/milestones/M8-ux-evidence";
const BASE = "http://localhost:3118";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const sr = require(ROOT + "/messages/sr.json").Landing;
const en = require(ROOT + "/messages/en.json").Landing;
const sfx = Date.now().toString(36);
const PW = "Ux-" + crypto.randomBytes(12).toString("hex");
const created = { users: [], emails: [], messageIds: [] };
const saveIds = () => fs.writeFileSync(`${EV}/test-data-ids.json`, JSON.stringify(created, null, 2));
const results = {};
const rec = (id, status, details) => { results[id] = { status, ...details }; console.log(id, status, JSON.stringify(details).slice(0, 400)); fs.writeFileSync(`${EV}/results.json`, JSON.stringify(results, null, 2)); };
const shot = (p, name, full = false) => p.screenshot({ path: `${EV}/${name}.png`, fullPage: full });
const flat = (o, out = []) => { for (const v of Object.values(o)) typeof v === "string" ? out.push(v) : flat(v, out); return out; };

async function blockExternal(ctx, seen) {
  await ctx.route(/^(?!http:\/\/localhost:3118).*/, (route) => { seen.push(route.request().url()); route.abort(); });
}
async function fillContact(p, v) {
  for (const [k, val] of Object.entries(v)) await p.locator(`#contact-${k}`).fill(val);
}
async function kept(p) {
  const o = {}; for (const k of ["name", "venueName", "contact", "message"]) o[k] = await p.locator(`#contact-${k}`).inputValue(); return o;
}

(async () => {
  const browser = await chromium.launch();
  try {
    // ---------- Desktop, Serbian (fresh context, no cookie) ----------
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const ext = []; await blockExternal(ctx, ext);
    const p = await ctx.newPage();
    const consoleErrors = []; p.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
    await p.goto(BASE + "/", { waitUntil: "networkidle" });
    await shot(p, "AS-001-AS-002-AS-023-hero-sr-desktop");
    const h1 = (await p.locator("h1").first().innerText()).trim();
    const h1Box = await p.locator("h1").first().boundingBox();
    const cta = p.getByRole("link", { name: sr.cta });
    const ctaBox = await cta.boundingBox().catch(() => null);
    const ctaHref = await cta.getAttribute("href").catch(() => null);
    const regNav = p.getByRole("navigation").getByRole("link", { name: sr.nav.register });
    const loginNav = p.getByRole("navigation").getByRole("link", { name: sr.nav.login });
    const navInfo = { login: await loginNav.getAttribute("href"), register: await regNav.getAttribute("href"), registerBox: await regNav.boundingBox() };
    rec("AS-001", h1 === "QR Order Easy" && ctaBox && ctaBox.y + ctaBox.height <= 800 && h1Box.y < 800 ? "PASS" : "FAIL", { h1, h1Box, ctaText: sr.cta, ctaHref, ctaBox, viewportHeight: 800 });
    const lang = await p.evaluate(() => document.documentElement.lang);
    const bodyText = await p.locator("body").innerText();
    const srHits = [sr.howItWorks.title, sr.features.title, sr.pricing.title, sr.faq.title, sr.contact.title, sr.nav.login].filter((s) => bodyText.includes(s));
    rec("AS-002", lang.startsWith("sr") && srHits.length === 6 ? "PASS" : "FAIL", { htmlLang: lang, serbianHeadingsFound: srHits });
    rec("AS-023", navInfo.login === "/prijava" && navInfo.register === "/registracija" ? "PASS" : "FAIL", navInfo);
    // AS-020 dark theme + orange primary
    const theme = await p.evaluate(() => {
      const cs = (el) => getComputedStyle(el);
      const btn = [...document.querySelectorAll("a,button")].find((e) => e.textContent.trim() === "Srpski" || e.getAttribute("aria-pressed") === "true");
      return { htmlClass: document.documentElement.className, bodyBg: cs(document.body).backgroundColor, bodyColor: cs(document.body).color, brandColor: cs(document.querySelector("header a")).color, activeLocaleBtnBg: btn ? cs(btn).backgroundColor : null, ctaBg: (() => { const a = [...document.querySelectorAll("a")].find((e) => e.textContent.includes("Registruj svoj lokal")); return a ? cs(a).backgroundColor : null; })() };
    });
    rec("AS-020", "CHECK", theme);
    // AS-021 icons
    const icons = await p.evaluate(() => {
      const svgs = [...document.querySelectorAll("main svg, header svg")];
      return { total: svgs.length, lucideClassed: svgs.filter((s) => [...s.classList].some((c) => c.startsWith("lucide"))).length, classes: [...new Set(svgs.map((s) => s.getAttribute("class")))].slice(0, 20), sampleInner: svgs.slice(0, 2).map((s) => s.outerHTML.slice(0, 300)), heroIcons: document.querySelectorAll('[data-testid="landing-icons"] svg').length };
    });
    await p.locator('[data-testid="landing-icons"]').screenshot({ path: `${EV}/AS-021-hero-icons.png` }).catch(() => {});
    rec("AS-021", icons.total > 0 && icons.lucideClassed === 0 ? "PASS" : "FAIL", icons);

    // AS-005 animation
    const steps = p.getByTestId("how-it-works-steps");
    const before = await steps.evaluate((ol) => ({ state: ol.dataset.state, items: [...ol.children].map((li) => ({ step: li.dataset.step, opacity: getComputedStyle(li).opacity, transform: getComputedStyle(li).transform })) }));
    await steps.scrollIntoViewIfNeeded();
    await p.waitForTimeout(150);
    const mid = await steps.evaluate((ol) => ({ state: ol.dataset.state, items: [...ol.children].map((li) => ({ step: li.dataset.step, opacity: Number(getComputedStyle(li).opacity).toFixed(2) })) }));
    await shot(p, "AS-005-how-it-works-mid-animation");
    await p.waitForTimeout(2500);
    const after = await steps.evaluate((ol) => ({ state: ol.dataset.state, items: [...ol.children].map((li) => ({ step: li.dataset.step, opacity: getComputedStyle(li).opacity, title: li.querySelector("h3").textContent })) }));
    await steps.screenshot({ path: `${EV}/AS-005-how-it-works-final.png` });
    const order = after.items.map((i) => i.title);
    const expected = ["scan", "choose", "order", "receive"].map((k) => sr.howItWorks.steps[k].title);
    rec("AS-005", before.state === "idle" && before.items.every((i) => i.opacity === "0") && after.state === "playing" && after.items.every((i) => i.opacity === "1") && JSON.stringify(order) === JSON.stringify(expected) ? "PASS" : "FAIL", { before, mid, after, expectedOrder: expected });

    // AS-006 features
    const featSec = p.locator("section", { has: p.getByRole("heading", { name: sr.features.title, exact: true }) });
    await featSec.scrollIntoViewIfNeeded(); await p.waitForTimeout(800);
    await featSec.screenshot({ path: `${EV}/AS-006-features-sr.png` });
    const featText = await featSec.innerText();
    const featItems = ["menu", "qr", "orders", "stats", "staff"].map((k) => ({ k, title: sr.features.items[k].title, found: featText.includes(sr.features.items[k].title) }));
    rec("AS-006", featItems.every((f) => f.found) ? "PASS" : "FAIL", { featItems });

    // AS-007 disclaimer
    const disc = p.locator("section", { has: p.getByRole("heading", { name: sr.disclaimer.title, exact: true }) });
    await disc.scrollIntoViewIfNeeded(); await disc.screenshot({ path: `${EV}/AS-007-disclaimer-sr.png` });
    const discText = await disc.innerText();
    rec("AS-007", /ne izdaje račune/.test(discText) && /ne zamjenjuje kasu/.test(discText) && /ubrzava naručivanje/.test(discText) && (await disc.isVisible()) ? "PASS" : "FAIL", { discText });

    // AS-010/011/012 pricing
    const price = await p.getByTestId("pricing-price").innerText();
    const trial = await p.getByTestId("pricing-trial").innerText();
    const pay = await p.getByTestId("pricing-payment").innerText();
    const priceSec = p.locator("section", { has: p.getByTestId("pricing-price") });
    await priceSec.scrollIntoViewIfNeeded(); await priceSec.screenshot({ path: `${EV}/AS-010-AS-011-AS-012-pricing-sr.png` });
    const priceSecText = await priceSec.innerText();
    const priceCount = await p.getByTestId("pricing-price").count();
    rec("AS-010", priceCount === 1 && /\d.*€\s*mjesečno/.test(price) ? "PASS" : "FAIL", { price, pricePlans: priceCount });
    rec("AS-011", /30 dana besplatne probe/.test(trial) ? "PASS" : "FAIL", { trial });
    const payLinks = await priceSec.locator("a").evaluateAll((as) => as.map((a) => ({ text: a.textContent.trim(), href: a.getAttribute("href") })));
    rec("AS-012", /ne plaća u aplikaciji/.test(pay) && /telefona/.test(pay) && /emaila/.test(pay) && /Instagrama/.test(pay) ? "PASS" : "FAIL", { pay, payLinks, priceSecText });

    // AS-008/009 FAQ
    const faq = p.getByTestId("faq-item-receipt");
    await faq.scrollIntoViewIfNeeded();
    const summary = faq.locator("summary"); const answer = faq.locator("p");
    const s0 = { open: await faq.evaluate((d) => d.open), answerVisible: await answer.isVisible() };
    await shot(p, "AS-009-faq-closed");
    await summary.click(); await p.waitForTimeout(200);
    const s1 = { open: await faq.evaluate((d) => d.open), answerVisible: await answer.isVisible(), answer: await answer.innerText() };
    await p.locator("#faq").screenshot({ path: `${EV}/AS-008-AS-009-faq-receipt-open.png` });
    await summary.click(); await p.waitForTimeout(200);
    const s2 = { open: await faq.evaluate((d) => d.open), answerVisible: await answer.isVisible() };
    await p.locator("#faq").screenshot({ path: `${EV}/AS-009-faq-closed-again.png` });
    rec("AS-008", /računima i kasom/.test(await summary.innerText()) && /i dalje izdaje račun kao i do sada/.test(s1.answer) ? "PASS" : "FAIL", { question: await summary.innerText(), answer: s1.answer });
    rec("AS-009", !s0.open && !s0.answerVisible && s1.open && s1.answerVisible && !s2.open && !s2.answerVisible ? "PASS" : "FAIL", { s0, s1: { open: s1.open, answerVisible: s1.answerVisible }, s2 });

    // AS-189 fields
    const form = p.getByTestId("contact-form");
    await form.scrollIntoViewIfNeeded();
    const labels = await p.locator("#contact label").evaluateAll((ls) => ls.filter((l) => l.offsetParent !== null).map((l) => l.textContent.trim()));
    const fieldNames = await form.locator("input:not([name=website]), textarea").evaluateAll((es) => es.map((e) => e.name));
    await p.locator("#contact").screenshot({ path: `${EV}/AS-189-contact-fields-sr.png` });
    rec("AS-189", JSON.stringify(fieldNames) === JSON.stringify(["name", "venueName", "contact", "message"]) && labels.includes("Ime") && labels.includes("Naziv lokala") && labels.includes("Email ili telefon") && labels.includes("Poruka") ? "PASS" : "FAIL", { labels, fieldNames });

    // AS-014 validation: empty submit, then each missing field, values kept
    const submit = form.getByRole("button", { name: sr.contact.submit });
    const before014 = (await admin.from("contact_messages").select("id", { count: "exact", head: true })).count;
    await submit.click();
    await p.locator("#contact-name-error").waitFor({ timeout: 15000 });
    const e0 = { error: await p.locator("#contact-name-error").innerText(), invalid: await p.locator("#contact-name").getAttribute("aria-invalid") };
    await p.locator("#contact").screenshot({ path: `${EV}/AS-014-empty-submit-error-name.png` });
    const cases = [];
    const email1 = `test-ux-m8-a-${sfx}@example.invalid`;
    const full = { name: `test-ux-m8 Ana ${sfx}`, venueName: `test-ux-m8 Kafe ${sfx}`, contact: email1, message: `test-ux-m8 poruka sa landing stranice ${sfx}` };
    for (const f of ["venueName", "contact", "message"]) {
      const v = { ...full, [f]: "" };
      await fillContact(p, v); await submit.click();
      await p.locator(`#contact-${f}-error`).waitFor({ timeout: 15000 });
      const k = await kept(p);
      cases.push({ emptyField: f, error: await p.locator(`#contact-${f}-error`).innerText(), invalid: await p.locator(`#contact-${f}`).getAttribute("aria-invalid"), valuesKept: Object.keys(v).every((x) => k[x] === v[x]), otherErrors: await p.locator('#contact [role="alert"]').count() });
      await p.locator("#contact").screenshot({ path: `${EV}/AS-014-missing-${f}-values-kept.png` });
    }
    // invalid contact (not email/phone)
    await fillContact(p, { ...full, contact: "abc" }); await submit.click();
    await p.locator("#contact-contact-error").waitFor({ timeout: 15000 });
    const kInv = await kept(p);
    cases.push({ invalidContact: "abc", error: await p.locator("#contact-contact-error").innerText(), valuesKept: kInv.name === full.name && kInv.message === full.message && kInv.contact === "abc" });
    await p.locator("#contact").screenshot({ path: `${EV}/AS-014-invalid-contact-values-kept.png` });
    const after014 = (await admin.from("contact_messages").select("id", { count: "exact", head: true })).count;
    rec("AS-014", e0.invalid === "true" && cases.slice(0, 3).every((c) => c.invalid === "true" && c.valuesKept && c.otherErrors === 1) && cases[3].valuesKept && before014 === after014 ? "PASS" : "FAIL", { emptySubmit: e0, cases, dbRowsBefore: before014, dbRowsAfter: after014 });

    // AS-013 successful submit (desktop sr), after previous error (values still there)
    await fillContact(p, full); created.emails.push(email1); saveIds();
    await submit.click();
    await p.getByTestId("contact-success").waitFor({ timeout: 20000 });
    const succ = await p.getByTestId("contact-success").innerText();
    await p.locator("#contact").screenshot({ path: `${EV}/AS-013-success-sr-desktop.png` });
    const row = (await admin.from("contact_messages").select("id,name,venue_name,email,phone,message,created_at").eq("email", email1)).data;
    row.forEach((r) => created.messageIds.push(r.id)); saveIds();
    rec("AS-013", succ === sr.contact.success && row.length === 1 ? "PASS" : "FAIL", { successText: succ, dbRows: row.map((r) => ({ id: r.id, name: r.name, venue_name: r.venue_name, email: r.email, phone: r.phone, created_at: r.created_at })) });

    // AS-017/018/019 social
    const soc = {};
    for (const k of ["instagram", "whatsapp", "viber"]) {
      const a = p.getByTestId(`social-${k}`);
      soc[k] = { count: await a.count(), href: await a.getAttribute("href").catch(() => null), target: await a.getAttribute("target").catch(() => null), label: await a.getAttribute("aria-label").catch(() => null) };
    }
    const socSec = p.locator("section", { has: p.getByTestId("social-instagram") });
    await socSec.scrollIntoViewIfNeeded(); await socSec.screenshot({ path: `${EV}/AS-017-AS-018-AS-019-social-buttons.png` });
    // click each: capture popup's first request URL (external requests are blocked, nothing leaves the machine)
    for (const k of ["instagram", "whatsapp"]) {
      const n0 = ext.length;
      const [pop] = await Promise.all([ctx.waitForEvent("page", { timeout: 10000 }).catch(() => null), p.getByTestId(`social-${k}`).click()]);
      if (pop) { await pop.waitForTimeout(1500); soc[k].popupOpened = true; soc[k].popupRequested = ext.slice(n0); await pop.close(); } else soc[k].popupOpened = false;
    }
    {
      const n0 = ext.length;
      const [pop] = await Promise.all([ctx.waitForEvent("page", { timeout: 8000 }).catch(() => null), p.getByTestId("social-viber").click()]);
      soc.viber.popupOpened = !!pop; if (pop) { soc.viber.popupUrl = pop.url(); await pop.waitForTimeout(800); soc.viber.popupRequested = ext.slice(n0); await pop.close(); }
    }
    const phoneDigits = (process.env.NEXT_PUBLIC_CONTACT_PHONE || "").replace(/\D/g, "");
    const ig = (process.env.NEXT_PUBLIC_INSTAGRAM_URL || "").replace(/^@/, "");
    soc.expect = { phoneDigitsLen: phoneDigits.length, igHandleMatches: soc.instagram.href ? soc.instagram.href.toLowerCase().includes(ig.toLowerCase().replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, "")) : false };
    rec("AS-017", soc.instagram.href && /^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]+\/?$/.test(soc.instagram.href) && soc.expect.igHandleMatches && soc.instagram.popupOpened && (soc.instagram.popupRequested || []).some((u) => u.startsWith(soc.instagram.href)) ? "PASS" : "FAIL", { ...soc.instagram });
    rec("AS-018", soc.whatsapp.href === `https://wa.me/${phoneDigits}` && soc.whatsapp.popupOpened && (soc.whatsapp.popupRequested || []).some((u) => u.startsWith("https://wa.me/" + phoneDigits)) ? "PASS" : "FAIL", { href: soc.whatsapp.href ? soc.whatsapp.href.replace(phoneDigits, "<platform phone digits>") : null, target: soc.whatsapp.target, popupOpened: soc.whatsapp.popupOpened, hrefEqualsWaMePlatformNumber: soc.whatsapp.href === `https://wa.me/${phoneDigits}` });
    rec("AS-019", soc.viber.href === `viber://chat?number=%2B${phoneDigits}` ? "PASS" : "FAIL", { href: soc.viber.href ? soc.viber.href.replace(phoneDigits, "<platform phone digits>") : null, target: soc.viber.target, popupOpened: soc.viber.popupOpened, popupUrl: soc.viber.popupUrl ? soc.viber.popupUrl.replace(phoneDigits, "<digits>") : null, hrefEqualsViberPlatformNumber: soc.viber.href === `viber://chat?number=%2B${phoneDigits}` });

    await p.evaluate(() => window.scrollTo(0, 0));
    await shot(p, "landing-sr-desktop-full", true);

    // ---------- AS-003/004 switch to English ----------
    const ctxE = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await blockExternal(ctxE, []);
    const pe = await ctxE.newPage();
    await pe.goto(BASE + "/", { waitUntil: "networkidle" });
    await pe.getByRole("group", { name: /^(Jezik|Language)$/ }).getByRole("button", { name: /English|Engleski/i }).click();
    await pe.waitForFunction(() => document.documentElement.lang.startsWith("en") || document.body.innerText.includes("How it works"), null, { timeout: 15000 }).catch(() => {});
    await pe.waitForTimeout(1500);
    await pe.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
    await pe.waitForTimeout(1500);
    await pe.screenshot({ path: `${EV}/AS-003-landing-en-desktop-full.png`, fullPage: true });
    const enText = await pe.locator("body").innerText();
    const fsr = flat(sr).filter((s) => s.length > 3 && !s.includes("{") && !["QR Order Easy", "Instagram", "WhatsApp", "Viber"].includes(s));
    const fen = flat(en).filter((s) => !s.includes("{"));
    const srLeft = fsr.filter((s) => enText.includes(s) && !fen.includes(s));
    const enVisible = [en.howItWorks.title, en.features.title, en.pricing.title, en.faq.title, en.contact.title, en.nav.login, en.nav.register, en.disclaimer.title, en.cta].filter((s) => enText.includes(s));
    const enDomSr = await pe.evaluate(() => { const rx = /[čćšžđČĆŠŽĐ]/; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const out = []; let n; while ((n = w.nextNode())) { const t = n.textContent.trim(); if (t && rx.test(t) && n.parentElement && n.parentElement.closest("body") && getComputedStyle(n.parentElement).display !== "none") out.push(t.slice(0, 80)); } return out; });
    const langE = await pe.evaluate(() => document.documentElement.lang);
    const cookies = (await ctxE.cookies()).map((c) => ({ name: c.name, value: c.name.toLowerCase().includes("locale") ? c.value : "(other)" }));
    rec("AS-003", langE.startsWith("en") && srLeft.length === 0 && enDomSr.length === 0 && enVisible.length === 9 ? "PASS" : "FAIL", { htmlLang: langE, serbianStringsStillVisible: srLeft, textNodesWithSerbianDiacritics: enDomSr, englishHeadingsFound: enVisible });
    // validation error and success in English too
    await pe.locator("#contact").scrollIntoViewIfNeeded();
    await pe.getByTestId("contact-form").getByRole("button", { name: en.contact.submit }).click();
    await pe.locator("#contact-name-error").waitFor({ timeout: 15000 });
    const enErr = await pe.locator("#contact-name-error").innerText();
    await pe.locator("#contact").screenshot({ path: `${EV}/AS-003-AS-014-contact-error-en.png` });
    await pe.reload({ waitUntil: "networkidle" });
    await pe.waitForTimeout(800);
    const reloadLang = await pe.evaluate(() => document.documentElement.lang);
    const reloadText = await pe.locator("body").innerText();
    await pe.screenshot({ path: `${EV}/AS-004-after-reload-en.png` });
    const cookiesAfter = (await ctxE.cookies()).filter((c) => c.name.toLowerCase().includes("locale")).map((c) => ({ name: c.name, value: c.value, expires: c.expires }));
    rec("AS-004", reloadLang.startsWith("en") && reloadText.includes(en.howItWorks.title) && !reloadText.includes(sr.howItWorks.title) ? "PASS" : "FAIL", { htmlLangAfterReload: reloadLang, localeCookies: cookiesAfter, enErrorText: enErr });
    // switch back to Serbian works
    await pe.getByRole("group", { name: /^(Jezik|Language)$/ }).getByRole("button", { name: /Srpski|Serbian/i }).click();
    await pe.waitForFunction(() => document.documentElement.lang.startsWith("sr"), null, { timeout: 15000 }).catch(() => {});
    results["AS-003"].switchBackToSr = await pe.evaluate(() => document.documentElement.lang);
    await ctxE.close();

    // ---------- Mobile widths: 360, 375, 390 ----------
    const mob = {};
    for (const w of [360, 375, 390]) {
      for (const loc of ["sr", "en"]) {
        const c = await browser.newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
        await blockExternal(c, []);
        if (loc === "en") await c.addCookies([{ name: cookies.find((x) => x.value === "en")?.name || "NEXT_LOCALE", value: "en", url: BASE }]);
        const m = await c.newPage();
        await m.goto(BASE + "/", { waitUntil: "networkidle" });
        await m.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 100)); } });
        await m.waitForTimeout(1500);
        // open a FAQ item too, to check expanded content
        await m.getByTestId("faq-item-receipt").locator("summary").click();
        const dims = await m.evaluate(() => {
          const de = document.documentElement; const vw = de.clientWidth;
          const wide = [...document.querySelectorAll("body *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > vw + 1 || r.left < -1) && !e.closest('[aria-hidden="true"]'); }).map((e) => ({ tag: e.tagName, cls: (e.getAttribute("class") || "").slice(0, 60), right: Math.round(e.getBoundingClientRect().right) })).slice(0, 8);
          const before = window.scrollX; window.scrollTo(500, window.scrollY); const sx = window.scrollX; window.scrollTo(before, window.scrollY);
          return { lang: de.lang, clientWidth: vw, scrollWidth: de.scrollWidth, bodyScrollWidth: document.body.scrollWidth, scrollXAfterTryingToScrollRight: sx, overflowingElements: wide };
        });
        await m.evaluate(() => window.scrollTo(0, 0));
        await m.screenshot({ path: `${EV}/AS-022-mobile-${w}-${loc}-full.png`, fullPage: true });
        await m.screenshot({ path: `${EV}/AS-001-mobile-${w}-${loc}-first-screen.png` });
        const cta = await m.getByRole("link", { name: (loc === "sr" ? sr : en).cta }).boundingBox();
        dims.ctaInFirstScreen = !!cta && cta.y + cta.height <= 800;
        // tap targets of nav and social
        dims.smallTapTargets = await m.evaluate(() => [...document.querySelectorAll("header a, header button, [data-testid^=social-], #contact button, #faq summary")].filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent.trim().slice(0, 30)));
        mob[`${w}-${loc}`] = dims;
        // mobile contact submit at 390 sr (one per width would hit throttle per IP needlessly)
        if (w === 390 && loc === "sr") {
          const email2 = `test-ux-m8-mobile-${sfx}@example.invalid`; created.emails.push(email2); saveIds();
          await m.locator("#contact").scrollIntoViewIfNeeded();
          await m.getByTestId("contact-form").getByRole("button", { name: sr.contact.submit }).tap();
          await m.locator("#contact-name-error").waitFor({ timeout: 15000 });
          await m.locator("#contact").screenshot({ path: `${EV}/AS-014-mobile-390-empty-error.png` });
          await fillContact(m, { name: `test-ux-m8 Mob ${sfx}`, venueName: `test-ux-m8 Bar ${sfx}`, contact: email2, message: `test-ux-m8 mobilna poruka ${sfx}` });
          await m.getByTestId("contact-form").getByRole("button", { name: sr.contact.submit }).tap();
          await m.getByTestId("contact-success").waitFor({ timeout: 20000 });
          await m.locator("#contact").screenshot({ path: `${EV}/AS-013-success-mobile-390.png` });
          const r2 = (await admin.from("contact_messages").select("id").eq("email", email2)).data; r2.forEach((r) => created.messageIds.push(r.id)); saveIds();
          mob.mobileSubmit = { success: await m.getByTestId("contact-success").innerText(), dbRows: r2.length };
        }
        await c.close();
      }
    }
    const noOverflow = Object.entries(mob).filter(([k]) => k !== "mobileSubmit").every(([, d]) => d.scrollWidth <= d.clientWidth && d.scrollXAfterTryingToScrollRight === 0);
    rec("AS-022", noOverflow ? "PASS" : "FAIL", mob);
    results["AS-013"].mobile390 = mob.mobileSubmit;
    results["AS-001"].mobileCtaInFirstScreen = Object.fromEntries(Object.entries(mob).filter(([k]) => k !== "mobileSubmit").map(([k, d]) => [k, d.ctaInFirstScreen]));
    fs.writeFileSync(`${EV}/results.json`, JSON.stringify(results, null, 2));

    // ---------- AS-016 / AS-055 superadmin ----------
    const saEmail = `test-ux-m8-superadmin-${sfx}@example.invalid`;
    const cu = await admin.auth.admin.createUser({ email: saEmail, password: PW, email_confirm: true });
    if (cu.error) throw cu.error; created.users.push(cu.data.user.id); created.emails.push(saEmail); saveIds();
    const pr = await admin.from("profiles").insert({ id: cu.data.user.id, role: "superadmin", username: `test_ux_m8_sa_${sfx}`.slice(0, 30), venue_id: null, display_name: "test-ux-m8 superadmin" });
    if (pr.error) throw pr.error;
    const cs = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const s = await cs.newPage();
    await s.goto(BASE + "/prijava");
    await s.getByLabel("Korisničko ime ili email").fill(saEmail);
    await s.getByLabel("Lozinka").fill(PW);
    await s.getByRole("button", { name: "Prijavi se" }).click();
    await s.waitForURL((u) => !u.pathname.startsWith("/prijava"), { timeout: 30000 });
    const landed = new URL(s.url()).pathname;
    await s.goto(BASE + "/admin/poruke", { waitUntil: "networkidle" });
    await s.getByTestId("messages-list").waitFor({ timeout: 20000 }).catch(() => {});
    const items = await s.getByTestId("message-item").evaluateAll((els) => els.map((e) => ({ name: e.querySelector('[data-testid="message-name"]')?.textContent, venue: e.querySelector('[data-testid="message-venue"]')?.textContent, contact: e.querySelector('[data-testid="message-contact"]')?.textContent, body: e.querySelector('[data-testid="message-body"]')?.textContent, read: e.dataset.read })));
    const mine = items.filter((i) => (i.contact || "").startsWith("test-ux-m8-"));
    const ours = s.getByTestId("message-item").filter({ hasText: sfx });
    await ours.first().scrollIntoViewIfNeeded().catch(() => {});
    await s.screenshot({ path: `${EV}/AS-055-AS-016-admin-messages.png` });
    if (await ours.count()) await ours.first().screenshot({ path: `${EV}/AS-055-AS-016-test-message-card.png` });
    rec("AS-055", landed.startsWith("/admin") && mine.length === 2 && mine.some((i) => i.contact === email1 && i.name === full.name && i.venue === full.venueName && i.body === full.message) ? "PASS" : "FAIL", { landedAfterLogin: landed, totalItemsOnPage: items.length, testItemsShown: mine });
    rec("AS-016", mine.length === 2 ? "PASS" : "FAIL", { note: "dev server started with RESEND_API_KEY/CONTACT_TO_EMAIL/CONTACT_FROM_EMAIL empty, so the email step reports not_configured (and test senders are skipped); messages still stored and listed", testItemsShown: mine.length, emailEnvEmptyInServer: "see dev-server start command" });
    // non-superadmin cannot see the page: anonymous context
    const anon = await browser.newContext(); const ap = await anon.newPage();
    await ap.goto(BASE + "/admin/poruke"); await ap.waitForTimeout(1500);
    results["AS-055"].anonymousRedirectedTo = new URL(ap.url()).pathname;
    await anon.close(); await cs.close();
    results._consoleErrorsDesktopSr = consoleErrors.slice(0, 10);
    results._externalRequestsBlocked = ext;
    fs.writeFileSync(`${EV}/results.json`, JSON.stringify(results, null, 2));
    await ctx.close();
  } catch (e) {
    console.error("RUN ERROR", e && e.stack);
    results._error = String(e && e.stack); fs.writeFileSync(`${EV}/results.json`, JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
  }
})();
