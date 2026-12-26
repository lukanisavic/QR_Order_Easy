// @vitest-environment node
import { execSync } from "node:child_process";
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
    // U CI-ju (push na main) očekivani SHA je onaj iz push-a (EXPECTED_SHA); lokalno je to vrh origin/main.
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

  it("test_AS_168_not_found_page_is_light_and_translated", async () => {
    const res = await fetch(`${site}/ova-stranica-ne-postoji-xyz`, { signal: t() });
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain("Stranica nije pronađena");
    expect(html).toContain("theme-brand");
    expect(html).not.toContain("theme-dark");
  });
});

// Ne traži tajne. Isporuka u Sentry je u sentry-delivery.test.ts.
describe.skipIf(!site && !strict)("AS-167 probne rute su zatvorene bez tokena", () => {
  it("test_AS_167_probe_endpoint_is_closed_without_token", async () => {
    const res = await fetch(`${site}/api/dev/sentry-probe?id=smoke-closed`, { signal: t() });
    expect(res.status).toBe(404);
  });

  it("test_AS_167_probe_page_without_token_is_a_real_404", async () => {
    const url = `${site}/dev/sentry-probe?id=smoke-closed`;
    for (const headers of [{}, { "x-probe-token": "wrong-token-0123456789" }] as Record<string, string>[]) {
      const res = await fetch(url, { headers, redirect: "manual", signal: t() });
      expect(res.status).toBe(404);
      expect(await res.text()).not.toContain("probe-sent");
    }
  });
});
