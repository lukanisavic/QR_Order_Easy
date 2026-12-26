// Pada ako Playwright JSON izvještaj ne dokazuje da su se OBAVEZNI spec fajlovi gosta stvarno izvršili
// i prošli na desktop-chromium i pixel-7. Zeleni job tako postaje dokaz, a ne pretpostavka:
// ne računa se ukupan broj testova nego svaki obavezni fajl po nazivu, na oba projekta.
// Upotreba: node scripts/check-e2e-projects.mjs playwright-results.json
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const PROJECTS = ["desktop-chromium", "pixel-7"];
// Landing specovi se izvršavaju samo na desktop-chromium (pixel-7 vodi samo specove gosta).
const DESKTOP_ONLY = ["desktop-chromium"];
// Obavezni fajlovi -> najmanji broj prošlih testova po projektu (broj = oba projekta; {min, projects} = samo navedeni).
export const REQUIRED_SPECS = {
  "AS-001-AS-003-AS-004-AS-023-landing.spec.ts": { min: 2, projects: DESKTOP_ONLY },
  "AS-005-how-it-works.spec.ts": { min: 2, projects: DESKTOP_ONLY },
  "AS-006-features.spec.ts": { min: 1, projects: DESKTOP_ONLY },
  "AS-007-disclaimer.spec.ts": { min: 1, projects: DESKTOP_ONLY },
  "AS-008-faq.spec.ts": { min: 1, projects: DESKTOP_ONLY },
  "AS-010-pricing.spec.ts": { min: 1, projects: DESKTOP_ONLY },
  "AS-017-social-buttons.spec.ts": { min: 3, projects: DESKTOP_ONLY },
  "AS-020.spec.ts": { min: 3, projects: DESKTOP_ONLY },
  "AS-022-AS-020-landing-responsive.spec.ts": { min: 11, projects: DESKTOP_ONLY }, // 4 širine x 2 jezika + 3 posebna testa
  "AS-013-AS-014-contact-submit.spec.ts": { min: 2, projects: DESKTOP_ONLY },
  "AS-048-AS-066-AS-075-AS-093-guest-route-reopen.spec.ts": 6,
  "AS-087-AS-094-AS-097-AS-047-AS-092-AS-116-AS-117-guest-route.spec.ts": 1,
  "AS-098-guest-branding.spec.ts": 1,
  "AS-100-AS-079-guest-products.spec.ts": 1,
  "AS-100-guest-category-focus.spec.ts": 1,
  "AS-102-AS-103-AS-104-AS-107-guest-cart.spec.ts": 1,
  "AS-105-AS-106-guest-cart-notes.spec.ts": 1,
  "AS-106-AS-109-AS-110-AS-120-guest-cart-state.spec.ts": 1,
  "AS-108-AS-109-AS-120-AS-092-guest-order-submit.spec.ts": 1,
  "AS-110-AS-113-AS-060-guest-device-orders.spec.ts": 1,
  "AS-111-AS-112-guest-order-status-live.spec.ts": 1,
  "AS-114-AS-115-guest-service-requests.spec.ts": 1,
  "AS-172-AS-173-service-request-cooldown.spec.ts": 1,
  "AS-079-AS-080-AS-081-guest-staff-products.spec.ts": 1,
  "AS-174-AS-175-guest-order-note.spec.ts": 1,
  "AS-177-AS-178-guest-daily-number.spec.ts": 1,
  "AS-190-guest-payment-no-total.spec.ts": 2,
  "AS-166-guest-order-flow.spec.ts": 1,
  "AS-043-AS-047-AS-092-admin-guest-flow.spec.ts": 2,
  "AS-155-AS-156-AS-157-guest-venue-settings.spec.ts": 1,
  // F227: jedini dokazi u pregledniku da JPG, izbor perioda/grafika i logo u PDF-u rade.
  "AS-067.spec.ts": { min: 2, projects: DESKTOP_ONLY },
  "AS-149-AS-150-AS-153-owner-stats.spec.ts": { min: 2, projects: DESKTOP_ONLY },
  "AS-185-qr-pdf-logo.spec.ts": { min: 1, projects: DESKTOP_ONLY },
  "AS-158-AS-159-AS-160-guest-panel-trial-banner.spec.ts": 1,
};

/** Vraća listu grešaka (prazna = dokaz je potpun). */
export function checkReport(report) {
  // stats[projekat][fajl] = { passed, notPassed }
  const stats = {};
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      const file = basename(spec.file ?? "");
      for (const t of spec.tests ?? []) {
        const last = t.results?.[t.results.length - 1]?.status;
        const s = ((stats[t.projectName] ??= {})[file] ??= { passed: 0, notPassed: 0 });
        if (last === "passed" && t.status !== "skipped") s.passed++;
        else s.notPassed++; // preskočen, pao, prekoračio vrijeme ili bez rezultata
      }
    }
    for (const s of suite.suites ?? []) walk(s);
  };
  for (const s of report.suites ?? []) walk(s);

  const errors = [];
  for (const p of PROJECTS) {
    // bilo koji preskočen ili pao test na ova dva projekta je greška (i van obaveznih fajlova)
    for (const [file, s] of Object.entries(stats[p] ?? {})) {
      if (!(file in REQUIRED_SPECS) && s.notPassed > 0) errors.push(`${p}: ${file} ima ${s.notPassed} preskočenih ili neuspjelih testova`);
    }
    for (const [file, req] of Object.entries(REQUIRED_SPECS)) {
      const min = typeof req === "number" ? req : req.min;
      if (typeof req !== "number" && !req.projects.includes(p)) continue;
      const s = stats[p]?.[file];
      if (!s) errors.push(`${p}: nedostaje obavezni fajl ${file}`);
      else if (s.notPassed > 0) errors.push(`${p}: ${file} ima ${s.notPassed} preskočenih ili neuspjelih testova`);
      else if (s.passed < min) errors.push(`${p}: ${file} ima ${s.passed} prošlih testova, potrebno je bar ${min}`);
    }
  }
  return errors;
}

/** Nazivi i poruke palih testova iz Playwright JSON izvještaja (za anotacije). */
export function failedTests(report) {
  const out = [];
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const last = t.results?.[t.results.length - 1];
        if (last && last.status !== "passed" && last.status !== "skipped") {
          const msg = String(last.error?.message ?? last.status).replace(/\u001b\[[0-9;]*m/g, "").replace(/\s+/g, " ").slice(0, 600);
          out.push(`${t.projectName} ${basename(spec.file ?? "")} > ${spec.title}: ${msg}`);
        }
      }
    }
    for (const s of suite.suites ?? []) walk(s);
  };
  for (const s of report.suites ?? []) walk(s);
  return out;
}

if (process.argv[1] && basename(process.argv[1]) === "check-e2e-projects.mjs") {
  const file = process.argv[2] ?? "playwright-results.json";
  const errors = checkReport(JSON.parse(readFileSync(file, "utf8")));
  for (const e of errors) console.error(`GRESKA: ${e}`);
  // Javne anotacije posla (/check-runs/<id>/annotations) pokazuju samo ::error:: linije.
  for (const e of errors) console.log(`::error::${e}`);
  for (const f of failedTests(JSON.parse(readFileSync(file, "utf8")))) console.log(`::error::${f}`);
  if (errors.length === 0) console.log(`OK: ${Object.keys(REQUIRED_SPECS).length} obaveznih fajlova gosta prošlo na ${PROJECTS.join(" i ")}`);
  process.exit(errors.length ? 1 : 0);
}
