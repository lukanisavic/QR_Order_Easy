// @vitest-environment node
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { chromium } from "@playwright/test";
import { describe, expect, it } from "vitest";

const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
const strict = Boolean(process.env.CI) || process.env.SMOKE === "1";
const t = () => AbortSignal.timeout(15_000);

// U strogom modu (CI ili SMOKE=1) nedostatak varijable je greška, ne preskakanje.
describe.skipIf(!site && !strict)("AS-168 objava na Vercelu", () => {
  it("test_AS_168_site_url_is_configured", () => {
    expect(site, "NEXT_PUBLIC_SITE_URL mora biti postavljen").toBeTruthy();
  });

  it("test_AS_168_production_url_responds_200_with_app_title", async () => {
    const res = await fetch(site as string, { redirect: "follow", signal: t() });
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("QR Order Easy");
  });

  it("test_AS_168_unknown_path_is_not_a_server_error", async () => {
    const res = await fetch(`${site}/ova-stranica-ne-postoji-xyz`, { signal: t() });
    expect(res.status).toBe(404);
  });

  it("test_AS_168_production_sha_equals_origin_main_head", async () => {
    // U CI-ju (deployment_status) je očekivani SHA onaj koji je objavljen (GITHUB_SHA); lokalno je to vrh origin/main.
    let head = process.env.EXPECTED_SHA || process.env.GITHUB_SHA || "";
    if (!head) {
      execSync("git fetch origin main", { stdio: "ignore" });
      head = execSync("git rev-parse origin/main").toString().trim();
    }
    let sha: string | null = null;
    const deadline = Date.now() + 120_000;
    do {
      const res = await fetch(`${site}/api/version`, { signal: t(), cache: "no-store" });
      if (res.ok) sha = ((await res.json()) as { sha: string | null }).sha;
      if (sha === head) break;
      await new Promise((r) => setTimeout(r, 10_000));
    } while (Date.now() < deadline);
    expect(sha).toBe(head);
  });

  it("test_AS_168_version_endpoint_is_dynamic_and_never_cached", async () => {
    const res = await fetch(`${site}/api/version`, { signal: t(), cache: "no-store" });
    expect(res.headers.get("x-vercel-cache") ?? "").not.toBe("PRERENDER");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("test_AS_168_not_found_page_is_dark_and_translated", async () => {
    const res = await fetch(`${site}/ova-stranica-ne-postoji-xyz`, { signal: t() });
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain("Stranica nije pronađena");
    expect(html).toContain("theme-dark");
  });
});

// AS-167: stvarna isporuka u Sentry. Traži SENTRY_PROBE_TOKEN (isti kao na Vercelu), SENTRY_AUTH_TOKEN (samo čitanje) i SENTRY_ORG.
const probeToken = process.env.SENTRY_PROBE_TOKEN;
const sentryAuth = process.env.SENTRY_AUTH_TOKEN;
const sentryOrg = process.env.SENTRY_ORG;
const sentryHost = process.env.SENTRY_API_HOST ?? "de.sentry.io";

async function waitForSentryEvent(id: string): Promise<boolean> {
  const deadline = Date.now() + 120_000;
  const url = `https://${sentryHost}/api/0/organizations/${sentryOrg}/issues/?query=${encodeURIComponent(`probe_id:${id}`)}&statsPeriod=1h`;
  while (Date.now() < deadline) {
    const res = await fetch(url, { headers: { authorization: `Bearer ${sentryAuth}` }, signal: t() });
    if (res.ok && ((await res.json()) as unknown[]).length > 0) return true;
    await new Promise((r) => setTimeout(r, 5_000));
  }
  return false;
}

describe.skipIf(!site || !probeToken || !sentryAuth || !sentryOrg)("AS-167 greške iz žive aplikacije stižu u Sentry", () => {
  it("test_AS_167_server_error_from_live_app_reaches_sentry", async () => {
    const id = `smoke-s-${randomUUID().slice(0, 8)}`;
    const res = await fetch(`${site}/api/dev/sentry-probe?id=${id}`, { headers: { "x-probe-token": probeToken as string }, signal: t() });
    expect(res.status).toBe(200);
    expect(await waitForSentryEvent(id)).toBe(true);
  });

  it("test_AS_167_browser_error_from_live_app_reaches_sentry", async () => {
    const id = `smoke-b-${randomUUID().slice(0, 8)}`;
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(`${site}/dev/sentry-probe?id=${id}&token=${encodeURIComponent(probeToken as string)}`);
      await page.getByTestId("probe-sent").waitFor();
      await page.waitForTimeout(3_000);
    } finally {
      await browser.close();
    }
    expect(await waitForSentryEvent(id)).toBe(true);
  });

  it("test_AS_167_probe_endpoint_is_closed_without_token", async () => {
    const res = await fetch(`${site}/api/dev/sentry-probe?id=smoke-closed`, { signal: t() });
    expect(res.status).toBe(404);
  });
});
