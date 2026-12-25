// F202 (AS-167): u produkcijskom buildu ništa lično ne smije stići u Sentry, a greške i dalje moraju stizati.
// Sve je lokalno i lažno: Supabase vraća 500 na svaki zahtjev, a DSN pokazuje na sakupljač na 127.0.0.1.
import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { gunzipSync } from "node:zlib";
import { chromium, type Browser } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const USERNAME = "tajni_konobar_f202";
const EMAIL = "tajni.gost.f202@example.test";
const PASSWORD = "Lazna-Lozinka-F202!x";
const CLIENT_IP = "203.0.113.77";
const COOKIE = "kolacic-tajni-f202";
const QUERY = "upit-tajni-f202";
const PROBE_TOKEN = "lazni-probe-token-f202-0123";
// lažna, neistekla sesija: proxy je provjerava kod (pokvarenog) auth servera
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const EXPIRES = Math.floor(Date.now() / 1000) + 3600;
const ACCESS_TOKEN = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "f206", exp: EXPIRES })}.cG90cGlzLWYyMDY`;
const REFRESH_TOKEN = "refresh-tajni-f206";
const SESSION_COOKIE = `base64-${b64({ access_token: ACCESS_TOKEN, refresh_token: REFRESH_TOKEN, token_type: "bearer", expires_at: EXPIRES, expires_in: 3600, user: { id: "f206" } })}`;
// F215: kod stola na obje adrese menija (štampana /m/ i /<naziv-lokala>/)
const TABLE_CODE_M = "f215TajniKodStola00AaM";
const TABLE_CODE_VENUE = "f215TajniKodStola00AaV";
const SECRETS = { TABLE_CODE_M, TABLE_CODE_VENUE, USERNAME, EMAIL, PASSWORD, CLIENT_IP, COOKIE, QUERY, PROBE_TOKEN, ACCESS_TOKEN, REFRESH_TOKEN, SESSION_COOKIE };

const envelopes: string[] = [];
const backendCalls: string[] = [];
let sentry: Server;
let backend: Server;
let app: ChildProcess | undefined;
let browser: Browser;
let site = "";
let anonymousSessionReports = -1;

function listen(handler: (req: IncomingMessage, res: ServerResponse, body: Buffer) => void): Promise<Server> {
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => handler(req, res, Buffer.concat(chunks)));
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}
const port = (s: Server) => (s.address() as AddressInfo).port;

async function freePort(): Promise<number> {
  const s = await listen(() => {});
  const p = port(s);
  await new Promise((r) => s.close(r));
  return p;
}

function next(args: string[], env: NodeJS.ProcessEnv): ChildProcess {
  return spawn(process.execPath, ["node_modules/next/dist/bin/next", ...args], { env, stdio: ["ignore", "pipe", "pipe"] });
}

type Item = { type: string; payload: Record<string, unknown> };
/** Envelope: zaglavlje, pa parovi (zaglavlje stavke, sadržaj). Sav sadržaj koji ovdje čitamo je JSON u jednom redu. */
function items(): Item[] {
  return envelopes.flatMap((text) => {
    const lines = text.split("\n").filter(Boolean);
    const out: Item[] = [];
    for (let i = 1; i + 1 < lines.length; i += 2) {
      out.push({ type: (JSON.parse(lines[i]) as { type: string }).type, payload: JSON.parse(lines[i + 1]) });
    }
    return out;
  });
}
type ErrorEvent = {
  environment?: string;
  transaction?: string;
  platform?: string;
  exception?: { values?: { value?: string; stacktrace?: { frames?: unknown[] } }[] };
};
const events = () => items().filter((i) => i.type === "event").map((i) => i.payload as ErrorEvent);

async function until(check: () => boolean, what: string, ms = 30_000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`nije stiglo: ${what}`);
    await new Promise((r) => setTimeout(r, 250));
  }
}

beforeAll(async () => {
  sentry = await listen((req, res, body) => {
    res.writeHead(200, { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "content-type": "application/json" });
    res.end("{}");
    if (req.method === "POST") envelopes.push((req.headers["content-encoding"] === "gzip" ? gunzipSync(body) : body).toString("utf8"));
  });
  backend = await listen((req, res) => {
    backendCalls.push(`${req.method} ${req.url}`);
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ code: "XX000", message: "lazni kvar baze", details: null, hint: null }));
  });

  const appPort = await freePort();
  site = `http://localhost:${appPort}`;
  // Svaki ključ iz .env.example dobija praznu ili lažnu vrijednost: .env ne smije da procuri u build (dotenv ne prepisuje).
  const blank = Object.fromEntries(
    [...readFileSync(".env.example", "utf8").matchAll(/^([A-Z0-9_]+)=/gm)].map((m) => [m[1], ""]),
  );
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...blank,
    NODE_ENV: "production",
    VERCEL_ENV: "preview",
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_SITE_URL: site,
    NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${port(backend)}`,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_lazni",
    SUPABASE_SECRET_KEY: "sb_secret_lazni",
    NEXT_PUBLIC_SENTRY_DSN: `http://lazni@127.0.0.1:${port(sentry)}/1`,
    SENTRY_PROBE_TOKEN: PROBE_TOKEN,
  };

  const build = next(["build"], env);
  let log = "";
  build.stdout?.on("data", (d) => (log += d));
  build.stderr?.on("data", (d) => (log += d));
  const code = await new Promise((r) => build.on("close", r));
  if (code !== 0) throw new Error(`next build (${code}):\n${log.slice(-4000)}`);

  app = next(["start", "-p", String(appPort)], env);
  app.stdout?.resume();
  app.stderr?.resume();
  const end = Date.now() + 60_000;
  while (!(await fetch(`${site}/prijava`).then((r) => r.ok, () => false))) {
    if (Date.now() > end) throw new Error("server se nije podigao");
    await new Promise((r) => setTimeout(r, 500));
  }
  envelopes.length = 0;
  browser = await chromium.launch();

  const context = await browser.newContext({
    // sentry-trace sa "-1": server mora uzorkovati ove zahtjeve, pa se provjeravaju i spanovi (inače samo 10%)
    extraHTTPHeaders: { "x-forwarded-for": CLIENT_IP, "sentry-trace": "0123456789abcdef0123456789abcdef-0123456789abcdef-1" },
  });
  await context.addCookies([{ name: "tajni", value: COOKIE, url: site }]);
  const page = await context.newPage();

  const submit = async (path: string, fields: Record<string, string>) => {
    await page.goto(`${site}${path}?x=${QUERY}`);
    for (const [name, value] of Object.entries(fields)) await page.locator(`input[name="${name}"]`).fill(value);
    const before = events().length;
    await page.locator('form button[type="submit"]').click();
    await until(() => events().length > before, `događaj poslije forme ${path}`);
  };
  await submit("/prijava", { identifier: USERNAME, password: PASSWORD });
  await submit("/prijava", { identifier: EMAIL, password: PASSWORD });
  await submit("/registracija", { venueName: "Lokal F202", username: USERNAME, email: EMAIL, password: PASSWORD });

  // greška u browseru čiji naslov nosi email, poslije fetch-a sa korisničkim imenom u adresi (breadcrumb)
  await page.evaluate((u) => fetch(u).then(() => {}), `/prijava?identifier=${USERNAME}`);
  await page.addScriptTag({ content: `setTimeout(() => { throw new Error("browser-kvar-f202 ${EMAIL}") }, 0)` });
  await until(() => events().some((e) => JSON.stringify(e).includes("browser-kvar-f202")), "greška iz browsera");

  const probe = await fetch(`${site}/api/dev/sentry-probe?id=leak-f202&x=${QUERY}`, {
    headers: { "x-probe-token": PROBE_TOKEN, cookie: `tajni=${COOKIE}`, "x-forwarded-for": CLIENT_IP },
  });
  expect(probe.status).toBe(200);
  await until(() => events().some((e) => JSON.stringify(e).includes("leak-f202")), "probna greška servera");
  // F206: neprijavljen posjetilac zaštićene stranice, pa posjetilac sa sesijom dok je auth server pokvaren
  await fetch(`${site}/panel`, { redirect: "manual" });
  await new Promise((r) => setTimeout(r, 3_000));
  anonymousSessionReports = events().filter((e) => JSON.stringify(e).includes("proxy session")).length;
  await fetch(`${site}/panel`, { redirect: "manual", headers: { cookie: `sb-127-auth-token=${SESSION_COOKIE}` } });
  await until(() => events().some((e) => JSON.stringify(e).includes("proxy session")), "kvar sesije u proxy-ju");
  // F215: meni gosta na obje adrese (baza je pokvarena), pa greška u browseru poslije navigacije na toj adresi
  for (const [path, mark] of [[`/m/${TABLE_CODE_M}`, "meni-m-f215"], [`/tajni-lokal/${TABLE_CODE_VENUE}`, "meni-lokal-f215"]]) {
    await page.goto(`${site}${path}`);
    await page.getByTestId("guest-load-error").waitFor({ timeout: 30_000 });
    await page.evaluate(() => fetch(location.href).then(() => {}));
    await page.evaluate(() => history.pushState({}, "", location.pathname));
    await page.addScriptTag({ content: `setTimeout(() => { throw new Error("${mark} " + location.href) }, 0)` });
    await until(() => events().some((e) => JSON.stringify(e).includes(mark)), `greška na ${mark}`);
  }
  // spanovi i sesije se šalju u paketima
  await new Promise((r) => setTimeout(r, 8_000));
});

afterAll(async () => {
  await browser?.close();
  app?.kill();
  sentry?.closeAllConnections();
  sentry?.close();
  backend?.closeAllConnections();
  backend?.close();
});

describe("AS-167 F202 produkcijski build ne šalje lične podatke u Sentry", () => {
  it("test_AS_167_failed_login_and_registration_send_no_password_identifier_cookie_or_ip", () => {
    // kontrola: forma je stvarno došla do lažnog backenda sa korisničkim imenom
    expect(backendCalls.some((c) => c.includes(`username=eq.${USERNAME}`))).toBe(true);
    const all = envelopes.join("\n");
    const leaked = Object.entries(SECRETS)
      .filter(([, value]) => all.includes(value) || all.includes(encodeURIComponent(value)))
      .map(([name]) => name);
    expect(leaked).toEqual([]);
    // Sentry ne smije ni sam da zaključi IP iz veze
    expect(all).not.toContain("{{auto}}");
    expect(all).not.toContain('"infer_ip":"auto"');
    expect(all).not.toContain("http.request.body");
  });

  it("test_AS_167_table_code_of_both_menu_addresses_is_scrubbed_in_server_and_browser_reports", () => {
    // kontrola: kod je stvarno stigao do baze, dakle strana je otvorena sa njim (curenje provjerava test iznad)
    const browserText = JSON.stringify(events().filter((e) => e.platform === "javascript"));
    expect(browserText).toContain("/m/[token]");
    expect(browserText).toContain("/tajni-lokal/[token]");
    expect(envelopes.join("\n")).toContain("meni-lokal-f215");
  });

  it("test_AS_167_handled_login_and_proxy_session_failures_are_reported_but_logged_out_visitors_are_not", () => {
    const titles = events().flatMap((e) => (e.exception?.values ?? []).map((v) => v.value ?? ""));
    expect(titles).toContain("login: auth unavailable");
    expect(titles.some((t) => t.startsWith("proxy session: "))).toBe(true);
    expect(anonymousSessionReports).toBe(0);
  });

  it("test_AS_167_errors_still_arrive_with_stack_trace_route_and_environment", () => {
    const server = events().filter((e) => e.platform === "node");
    const browserEvents = events().filter((e) => e.platform === "javascript");
    for (const list of [server, browserEvents]) {
      expect(list.length).toBeGreaterThan(0);
      expect(list.some((e) => (e.exception?.values?.at(-1)?.stacktrace?.frames?.length ?? 0) > 0)).toBe(true);
    }
    for (const event of server) expect(event.environment).toBe("preview");
    // F206: i browser zna da je ovo preview
    for (const event of browserEvents) expect(event.environment).toBe("preview");
    expect(server.some((e) => e.transaction?.includes("/prijava"))).toBe(true);
    expect(server.some((e) => e.transaction?.includes("/registracija"))).toBe(true);
    // spanovi su stvarno poslani, dakle provjera curenja ih je obuhvatila
    expect(items().some((i) => i.type === "span")).toBe(true);
  });
});
