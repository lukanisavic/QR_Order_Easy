// @vitest-environment node
import { randomUUID } from "node:crypto";
import { chromium } from "@playwright/test";
import { describe, expect, it } from "vitest";
import { smokeRequirement } from "../helpers/smoke-requirements";

// AS-167: stvarna isporuka u Sentry. SENTRY_PROBE_TOKEN mora biti isti kao na Vercelu; SENTRY_AUTH_TOKEN je samo za čitanje.
const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
const probeToken = process.env.SENTRY_PROBE_TOKEN ?? "";
const sentryHost = process.env.SENTRY_API_HOST ?? "de.sentry.io";
const t = () => AbortSignal.timeout(15_000);

const SEND = ["NEXT_PUBLIC_SITE_URL", "SENTRY_PROBE_TOKEN"];
const READ_BACK = [...SEND, "SENTRY_AUTH_TOKEN", "SENTRY_ORG"];

function check(name: string, needs: string[], fn: () => Promise<void>) {
  const { mode, missing } = smokeRequirement(process.env, needs);
  if (mode === "run") it(name, fn);
  else if (mode === "skip") it.skip(`${name} [NOT RUN: nedostaje ${missing.join(", ")}]`, fn);
  else
    it(name, () => {
      throw new Error(`NOT RUN: nedostaje ${missing.join(", ")}`);
    });
}

async function sendServerProbe(id: string): Promise<string> {
  const res = await fetch(`${site}/api/dev/sentry-probe?id=${id}`, { headers: { "x-probe-token": probeToken }, signal: t() });
  expect(res.status).toBe(200);
  const body = (await res.json()) as { eventId: string; flushed: boolean };
  expect(body.flushed).toBe(true);
  console.log(`Sentry server event ${body.eventId} (probe_id ${id})`);
  return body.eventId;
}

/** Otvara probnu stranicu (token samo u zaglavlju tog zahtjeva) i čeka da Sentry ingest primi događaj. */
async function sendBrowserProbe(id: string): Promise<void> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const origin = new URL(site as string).origin;
    await page.route(
      (url) => url.origin === origin && url.pathname === "/dev/sentry-probe",
      (route) => route.continue({ headers: { ...route.request().headers(), "x-probe-token": probeToken } }),
    );
    const ingest = page.waitForResponse((r) => r.url().includes("/envelope/") && (r.request().postData() ?? "").includes(id), {
      timeout: 30_000,
    });
    await page.goto(`${site}/dev/sentry-probe?id=${id}`);
    await page.getByTestId("probe-sent").waitFor();
    const res = await ingest;
    expect(res.status()).toBe(200);
    const eventId = /"event_id":"([0-9a-f]{32})"/.exec(res.request().postData() ?? "")?.[1];
    console.log(`Sentry browser event ${eventId} (probe_id ${id})`);
    expect(page.url()).not.toContain(probeToken);
  } finally {
    await browser.close();
  }
}

async function waitForSentryEvent(id: string): Promise<boolean> {
  const deadline = Date.now() + 120_000;
  const url = `https://${sentryHost}/api/0/organizations/${process.env.SENTRY_ORG}/issues/?query=${encodeURIComponent(`probe_id:${id}`)}&statsPeriod=1h`;
  while (Date.now() < deadline) {
    const res = await fetch(url, { headers: { authorization: `Bearer ${process.env.SENTRY_AUTH_TOKEN}` }, signal: t() });
    if (res.ok && ((await res.json()) as unknown[]).length > 0) return true;
    await new Promise((r) => setTimeout(r, 5_000));
  }
  return false;
}

const newId = (side: "s" | "b") => `smoke-${side}-${randomUUID().slice(0, 8)}`;

describe("AS-167 greške iz žive aplikacije se šalju u Sentry", () => {
  check("test_AS_167_server_error_from_live_app_is_sent_to_sentry", SEND, async () => {
    await sendServerProbe(newId("s"));
  });
  check("test_AS_167_browser_error_from_live_app_is_accepted_by_sentry_ingest", SEND, async () => {
    await sendBrowserProbe(newId("b"));
  });
});

describe("AS-167 greške iz žive aplikacije su vidljive u Sentry (čitanje nazad)", () => {
  check("test_AS_167_server_error_from_live_app_reaches_sentry", READ_BACK, async () => {
    const id = newId("s");
    await sendServerProbe(id);
    expect(await waitForSentryEvent(id)).toBe(true);
  });
  check("test_AS_167_browser_error_from_live_app_reaches_sentry", READ_BACK, async () => {
    const id = newId("b");
    await sendBrowserProbe(id);
    expect(await waitForSentryEvent(id)).toBe(true);
  });
});
