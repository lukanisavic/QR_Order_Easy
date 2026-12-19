// Pada ako Playwright JSON izvještaj ne dokazuje da su se testovi gosta stvarno izvršili
// (i prošli) na desktop-chromium i pixel-7. Zeleni job tako postaje dokaz, a ne pretpostavka.
// Upotreba: node scripts/check-e2e-projects.mjs playwright-results.json
import { readFileSync } from "node:fs";

const file = process.argv[2] ?? "playwright-results.json";
const report = JSON.parse(readFileSync(file, "utf8"));
const REQUIRED = ["desktop-chromium", "pixel-7"];
const counts = {};

function walk(suite) {
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      const c = (counts[t.projectName] ??= { passed: 0, skipped: 0, failed: 0, guest: 0 });
      const last = t.results?.[t.results.length - 1]?.status;
      if (last === "passed") c.passed++;
      else if (last === "skipped" || t.status === "skipped") c.skipped++;
      else c.failed++;
      if (/guest|AS-172/.test(spec.file ?? "") && last === "passed") c.guest++;
    }
  }
  for (const s of suite.suites ?? []) walk(s);
}
for (const s of report.suites ?? []) walk(s);

console.log("Playwright po projektu:", JSON.stringify(counts));
let bad = false;
for (const p of REQUIRED) {
  const c = counts[p];
  if (!c || c.guest === 0) {
    console.error(`GRESKA: nijedan test gosta nije prosao na projektu ${p}`);
    bad = true;
  } else if (c.skipped > 0 || c.failed > 0) {
    console.error(`GRESKA: projekat ${p} ima preskocenih (${c.skipped}) ili palih (${c.failed}) testova`);
    bad = true;
  }
}
if (!counts["pixel-7"] || counts["pixel-7"].passed < 20) {
  console.error("GRESKA: pixel-7 je izvrsio manje od 20 testova gosta");
  bad = true;
}
process.exit(bad ? 1 : 0);
