const ROOT = "C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy";
const { createRequire } = require("node:module");
const req = createRequire(ROOT + "/package.json");
const { chromium } = req("@playwright/test");
const fs = require("node:fs");
const EV = ROOT + "/missions/20261212-224210/milestones/M8-ux-evidence";
const BASE = "http://localhost:3118";
const out = {};
(async () => {
  const b = await chromium.launch();
  try {
    for (const [label, vp, opts] of [["desktop-1280x400", { width: 1280, height: 400 }, {}], ["mobile-390", { width: 390, height: 844 }, { isMobile: true, hasTouch: true }], ["reduced-motion-390", { width: 390, height: 844 }, { isMobile: true, hasTouch: true, reducedMotion: "reduce" }]]) {
      const c = await b.newContext({ viewport: vp, ...opts });
      await c.route(/^(?!http:\/\/localhost:3118).*/, (r) => r.abort());
      const p = await c.newPage();
      await p.goto(BASE + "/", { waitUntil: "networkidle" });
      await p.waitForTimeout(500);
      const ol = p.getByTestId("how-it-works-steps");
      const snap = () => ol.evaluate((o) => ({ state: o.dataset.state, op: [...o.children].map((li) => Number(getComputedStyle(li).opacity).toFixed(2)), titles: [...o.children].map((li) => li.querySelector("h3").textContent) }));
      const r = { beforeScroll: await snap(), frames: [] };
      await ol.evaluate((o) => o.scrollIntoView({ block: "start" }));
      const t0 = Date.now();
      for (let i = 0; i < 14; i++) {
        const s = await snap(); r.frames.push({ ms: Date.now() - t0, state: s.state, op: s.op });
        if (label === "desktop-1280x400" && [1, 4, 8].includes(i)) await p.screenshot({ path: `${EV}/AS-005-${label}-frame-${i}.png` });
        await p.waitForTimeout(150);
      }
      r.titles = r.beforeScroll.titles;
      await ol.screenshot({ path: `${EV}/AS-005-${label}-final.png` });
      out[label] = r;
      await c.close();
    }
    // AS-189: visible (non-hidden) form controls only
    const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await c.newPage();
    await p.goto(BASE + "/", { waitUntil: "networkidle" });
    out.AS189 = await p.getByTestId("contact-form").locator("input, textarea").evaluateAll((es) => es.map((e) => ({ name: e.name, type: e.type, visible: !!e.offsetParent && !e.closest('[aria-hidden="true"]'), label: e.id ? (document.querySelector(`label[for="${e.id}"]`) || {}).textContent : null })));
    await c.close();
  } finally { await b.close(); }
  fs.writeFileSync(`${EV}/results-recheck.json`, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out));
})();
