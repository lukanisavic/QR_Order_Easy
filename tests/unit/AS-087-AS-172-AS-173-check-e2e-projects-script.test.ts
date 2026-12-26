// @vitest-environment node
/**
 * F161: dokaz da CI skripta za dokaz testova gosta pada kad obavezni spec fajl nedostaje, ima preskočen
 * ili pao test, ili ima premalo prošlih testova, na bilo kojem od dva projekta (lažni izvještaji).
 * Pokriva testove tvrdnji AS-087, AS-172 i AS-173 (testovi gosta moraju stvarno proći na oba projekta).
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const dir = mkdtempSync(path.join(tmpdir(), "f161-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const REQUIRED: Record<string, number> = {
  "AS-048-AS-066-AS-075-AS-093-guest-route-reopen.spec.ts": 6,
  "AS-087-AS-094-AS-097-AS-047-AS-092-AS-116-AS-117-guest-route.spec.ts": 6,
  "AS-098-guest-branding.spec.ts": 4,
  "AS-100-AS-079-guest-products.spec.ts": 2,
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
  "AS-158-AS-159-AS-160-guest-panel-trial-banner.spec.ts": 1,
};
// F184: landing specovi (AS-020 i dr.) su obavezni samo na desktop-chromium; pixel-7 vodi samo specove gosta.
const LANDING: Record<string, number> = {
  "AS-001-AS-003-AS-004-AS-023-landing.spec.ts": 2,
  "AS-005-how-it-works.spec.ts": 2,
  "AS-006-features.spec.ts": 1,
  "AS-007-disclaimer.spec.ts": 1,
  "AS-008-faq.spec.ts": 1,
  "AS-010-pricing.spec.ts": 1,
  "AS-017-social-buttons.spec.ts": 3,
  "AS-020.spec.ts": 3,
  "AS-022-AS-020-landing-responsive.spec.ts": 11,
  "AS-013-AS-014-contact-submit.spec.ts": 2,
  // F227: također samo desktop-chromium.
  "AS-067.spec.ts": 2,
  "AS-149-AS-150-AS-153-owner-stats.spec.ts": 2,
  "AS-185-qr-pdf-logo.spec.ts": 1,
};
type Spec = { file: string; tests: { projectName: string; status?: string; results: { status: string }[] }[] };
const mkTest = (projectName: string, status = "passed") => ({ projectName, results: [{ status }] });

function report(opts: { drop?: { project?: string; file: string }; override?: (file: string, project: string) => string[] | undefined; extra?: Spec[] } = {}) {
  const specs: Spec[] = [];
  for (const [file, n] of Object.entries(REQUIRED)) {
    const tests = [];
    for (const project of ["desktop-chromium", "pixel-7"]) {
      if (opts.drop && opts.drop.file === file && (!opts.drop.project || opts.drop.project === project)) continue;
      const statuses = opts.override?.(file, project) ?? Array(n).fill("passed");
      for (const st of statuses) tests.push(mkTest(project, st));
    }
    specs.push({ file, tests });
  }
  for (const [file, n] of Object.entries(LANDING)) {
    if (opts.drop && opts.drop.file === file) continue;
    const statuses = opts.override?.(file, "desktop-chromium") ?? Array(n).fill("passed");
    specs.push({ file, tests: statuses.map((st) => mkTest("desktop-chromium", st)) });
  }
  specs.push(...(opts.extra ?? []));
  return { suites: [{ title: "x", specs: [], suites: [{ title: "y", specs }] }] };
}

function run(r: unknown) {
  const f = path.join(dir, `r-${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(f, JSON.stringify(r));
  const p = spawnSync(process.execPath, ["scripts/check-e2e-projects.mjs", f], { encoding: "utf8" });
  return { code: p.status, err: p.stderr };
}

describe("scripts/check-e2e-projects.mjs", () => {
  it("test_AS_087_complete_report_passes", () => {
    expect(run(report()).code).toBe(0);
  });

  it("test_AS_172_AS_173_fails_when_cooldown_spec_missing_on_pixel_7_only", () => {
    const r = run(report({ drop: { project: "pixel-7", file: "AS-172-AS-173-service-request-cooldown.spec.ts" } }));
    expect(r.code).toBe(1);
    expect(r.err).toContain("pixel-7");
    expect(r.err).toContain("AS-172-AS-173-service-request-cooldown.spec.ts");
  });

  it("test_AS_087_fails_when_any_required_guest_file_vanishes_on_either_project", () => {
    for (const file of Object.keys(REQUIRED)) {
      for (const project of ["desktop-chromium", "pixel-7"]) {
        const r = run(report({ drop: { project, file } }));
        expect(r.code, `${project} ${file}`).toBe(1);
        expect(r.err).toContain(file);
      }
    }
  });

  it("test_AS_087_fails_when_reopen_spec_has_fewer_than_6_tests_even_with_many_other_passes", () => {
    const r = run(report({ override: (f, p) => (f.includes("reopen") && p === "pixel-7" ? Array(5).fill("passed") : undefined) }));
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/reopen.*5 prošlih/);
  });

  it("test_AS_173_fails_on_skipped_or_failed_required_test", () => {
    expect(run(report({ override: (f, p) => (f.includes("cooldown") && p === "desktop-chromium" ? ["skipped"] : undefined) })).code).toBe(1);
    expect(run(report({ override: (f, p) => (f.includes("guest-branding") && p === "pixel-7" ? ["passed", "passed", "passed", "failed"] : undefined) })).code).toBe(1);
  });

  it("test_AS_172_fails_on_skipped_test_in_non_required_file_on_checked_project", () => {
    const extra: Spec[] = [{ file: "AS-999.spec.ts", tests: [mkTest("pixel-7", "skipped")] }];
    expect(run(report({ extra })).code).toBe(1);
  });

  it("test_AS_087_flaky_test_that_passed_on_retry_counts_as_passed", () => {
    const r = report();
    const spec = r.suites[0].suites[0].specs[0];
    spec.tests[0].results = [{ status: "failed" }, { status: "passed" }];
    expect(run(r).code).toBe(0);
  });

  it("test_AS_087_empty_report_fails", () => {
    expect(run({ suites: [] }).code).toBe(1);
  });

  it("test_AS_013_AS_014_fails_when_contact_submit_spec_has_too_few_tests_and_responsive_spec_below_11", () => {
    const one = run(report({ override: (f, p) => (f.includes("contact-submit") && p === "desktop-chromium" ? ["passed"] : undefined) }));
    expect(one.code).toBe(1);
    expect(one.err).toMatch(/contact-submit.*1 prošlih/);
    const four = run(report({ override: (f, p) => (f.includes("landing-responsive") && p === "desktop-chromium" ? Array(10).fill("passed") : undefined) }));
    expect(four.code).toBe(1);
    expect(four.err).toMatch(/landing-responsive.*10 prošlih/);
  });

  it("test_AS_020_fails_when_any_landing_spec_vanishes_or_is_skipped_on_desktop", () => {
    for (const file of Object.keys(LANDING)) {
      const gone = run(report({ drop: { file } }));
      expect(gone.code, file).toBe(1);
      expect(gone.err).toContain(file);
      const skipped = run(report({ override: (f, p) => (f === file && p === "desktop-chromium" ? ["skipped"] : undefined) }));
      expect(skipped.code, file).toBe(1);
    }
  });

  it("test_AS_067_AS_150_AS_153_AS_185_new_browser_proofs_cannot_vanish_be_skipped_or_shrink", () => {
    for (const [file, min] of [["AS-067.spec.ts", 2], ["AS-149-AS-150-AS-153-owner-stats.spec.ts", 2], ["AS-185-qr-pdf-logo.spec.ts", 1]] as const) {
      expect(run(report({ drop: { file } })).code, file).toBe(1);
      const short = run(report({ override: (f, p) => (f === file && p === "desktop-chromium" ? Array(min - 1).fill("passed") : undefined) }));
      expect(short.code, file).toBe(1);
      expect(short.err).toContain(file);
    }
  });

  it("test_AS_020_landing_specs_are_not_required_on_pixel_7", () => {
    expect(run(report()).code).toBe(0);
  });
});
