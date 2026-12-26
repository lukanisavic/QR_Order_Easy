// Provjera prerender upozorenja (URL podaci van Suspense, Date.now bez connection(), neuspjela instant validacija).
// 1) skenira izlaz `next build`; 2) pokreće dev server i otvara rute anonimno I prijavljen (vlasnik, osoblje, superadmin).
// Pada na: zauzet port (IPv4 i IPv6), tijelo odgovora sa Next error-boundary oznakama (i uz 200), `⨯`/Error: redove u dev izlazu, izlazak dev servera prije spremnosti, bilo koji 5xx, upozorenja u build/dev izlazu.
// Na kraju čeka da se cijelo stablo procesa ugasi (nema zaostalog `next dev`).
// F224: radi samo nad lokalnom bazom (NEXT_PUBLIC_SUPABASE_URL na 127.0.0.1/localhost), osim uz CHECK_ALLOW_REMOTE_DB=1;
// test nalozi imaju nasumične lozinke, brišu se i na Ctrl+C, a neuspjelo brisanje obara skriptu.
import { spawn } from "node:child_process";
import nextEnv from "@next/env";
import { portInUse, scanBody, scanOutput } from "./prerender-checks.mjs";
import { cleanupFailureMessage, createStopper, createTestData, randomPassword, remoteDbRefusal } from "./prerender-data.mjs";

// Dozvola se čita prije .env fajlova: mora biti data izričito za ovo pokretanje.
const allowRemoteDb = process.env.CHECK_ALLOW_REMOTE_DB === "1";
nextEnv.loadEnvConfig(process.cwd());
const refusal = remoteDbRefusal(process.env.NEXT_PUBLIC_SUPABASE_URL, allowRemoteDb);
if (refusal) {
  console.error(refusal);
  process.exit(1);
}

const PORT = Number(process.env.CHECK_PORT ?? "3187");
const BASE = `http://localhost:${PORT}`;
const ANON_ROUTES = ["/prijava", "/prijava?next=/panel&registered=1", "/panel", "/osoblje", "/admin", "/na-cekanju", "/iskljucen", "/odbijen", "/nalog", "/m/nepostojeci-token-za-provjeru-1234", "/m/a/b/c"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function start(args) {
  const child = spawn("npx", ["next", ...args], {
    shell: true,
    detached: process.platform !== "win32",
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });
  const proc = { child, out: "", exited: false, code: null };
  child.stdout.on("data", (d) => (proc.out += d));
  child.stderr.on("data", (d) => (proc.out += d));
  proc.done = new Promise((resolve) =>
    child.on("close", (code) => {
      proc.exited = true;
      proc.code = code;
      resolve(code);
    }),
  );
  return proc;
}

async function killTree(proc) {
  if (proc.exited) return;
  if (process.platform === "win32") {
    await new Promise((r) => spawn("taskkill", ["/pid", String(proc.child.pid), "/T", "/F"]).on("close", r));
  } else {
    try {
      process.kill(-proc.child.pid, "SIGKILL");
    } catch {
      /* već ugašen */
    }
  }
  await Promise.race([proc.done, sleep(10_000)]);
}

const problems = [];
const warn = (out, label, { errors = false } = {}) => {
  const { prerender, errors: errLines } = scanOutput(out);
  if (prerender.length) problems.push(`${label}: prerender upozorenja:\n${prerender.join("\n")}`);
  if (errors && errLines.length) problems.push(`${label}: greške u izlazu:\n${errLines.join("\n")}`);
};

async function hit(path, ctx, label) {
  const res = await (ctx ? ctx.request.get(`${BASE}${path}`, { maxRedirects: 0 }) : fetch(`${BASE}${path}`, { redirect: "manual" }));
  const status = typeof res.status === "function" ? res.status() : res.status;
  if (status >= 500) problems.push(`${label} ${path} -> HTTP ${status}`);
  // Tijelo se čita: greška u Suspense granici stiže poslije zaglavlja 200, pa se vidi samo u HTML-u.
  const body = typeof res.text === "function" ? await res.text() : "";
  const found = scanBody(body);
  if (found.length) problems.push(`${label} ${path} -> HTTP ${status}, tijelo sadrži: ${found.join(", ")}`);
}

async function loggedInChecks() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) {
    if (process.env.CI) problems.push("SUPABASE_SECRET_KEY nedostaje u CI-ju: prijavljene rute nisu provjerene");
    else console.warn("SUPABASE_SECRET_KEY nije postavljen: preskačem provjeru prijavljenih ruta (lokalno).");
    return;
  }
  const { createClient } = await import("@supabase/supabase-js");
  const { chromium } = await import("@playwright/test");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false } });
  const sfx = Date.now().toString(36);
  const password = randomPassword();
  if (stopper.running()) return;
  testData = createTestData(admin);
  try {
    // Playwright sam gasi proces na Ctrl+C, čime bi preskočio brisanje test podataka.
    browser = await chromium.launch({ handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
    const venueId = await testData.createVenue({ name: `test-prerender-${sfx}`, status: "active" });
    const mk = async (tag, role, vid) => {
      const email = `test-prerender-${tag}-${sfx}@example.invalid`;
      await testData.createAccount({ email, password, profile: { role, username: `test.pre${tag}.${sfx}`.slice(0, 30), venue_id: vid, display_name: tag } });
      return email;
    };
    const sets = [
      [await mk("own", "owner", venueId), /\/panel/, ["/panel", "/panel/proizvodi", "/panel/kategorije", "/panel/stolovi", "/panel/zaposleni", "/panel/statistika", "/panel/podesavanja"]],
      [await mk("stf", "staff", venueId), /\/osoblje/, ["/osoblje"]],
      [await mk("sup", "superadmin", null), /\/admin/, ["/admin", "/admin/lokali", "/admin/lokali/novi", `/admin/lokali/${venueId}/lozinka`]],
    ];
    for (const [email, home, routes] of sets) {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto(`${BASE}/prijava`);
      await page.getByLabel(/Korisničko ime ili email/).fill(email);
      await page.getByLabel("Lozinka").fill(password);
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await page.waitForURL(home, { timeout: 60_000 });
      for (const r of routes) await hit(r, ctx, `prijavljen(${email.split("-")[2]})`);
      await ctx.close();
    }
  } catch (e) {
    problems.push(`prijavljene rute: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    // Brisanje prvo: ni greška pri gašenju preglednika ne smije ostaviti naloge u bazi.
    const failures = await testData.remove();
    if (failures.length) problems.push(cleanupFailureMessage(failures));
    await browser?.close();
  }
}

let dev;
let build;
let browser;
let testData;
const stopper = createStopper({
  current: () => ({
    data: testData,
    closers: [() => browser?.close(), () => dev && killTree(dev), () => build && killTree(build)],
  }),
});
process.on("SIGINT", () => void stopper.stop("SIGINT"));
process.on("SIGTERM", () => void stopper.stop("SIGTERM"));
process.on("SIGHUP", () => void stopper.stop("SIGHUP"));
process.on("SIGBREAK", () => void stopper.stop("SIGBREAK"));
try {
  if (await portInUse(PORT)) throw new Error(`Port ${PORT} je već zauzet; zaustavi taj proces ili postavi CHECK_PORT.`);

  if (!process.env.CHECK_SKIP_BUILD) {
    build = start(["build"]);
    const code = await build.done;
    if (code !== 0) problems.push(`next build je pao (exit ${code}):\n${build.out.slice(-2000)}`);
    warn(build.out, "next build");
  }

  if (stopper.running()) await stopper.running();
  dev = start(["dev", "-p", String(PORT)]);
  let ready = false;
  for (let i = 0; i < 180 && !ready; i++) {
    if (dev.exited) throw new Error(`Dev server se ugasio prije spremnosti (exit ${dev.code}):\n${dev.out.slice(-2000)}`);
    try {
      await fetch(`${BASE}/prijava`, { redirect: "manual" });
      ready = true;
    } catch {
      await sleep(1000);
    }
  }
  if (!ready) throw new Error("Dev server nije postao spreman na vrijeme.");

  for (const r of ANON_ROUTES) await hit(r, null, "anonimno");
  await loggedInChecks();
  await sleep(3000);
  if (dev.exited) problems.push(`Dev server se ugasio tokom provjere (exit ${dev.code})`);
  warn(dev.out, "next dev", { errors: true });
} catch (e) {
  problems.push(e instanceof Error ? e.message : String(e));
} finally {
  if (dev) await killTree(dev);
}

// Prekid u toku: izlaz i kod određuje on, tek kad obriše test podatke.
if (stopper.running()) await stopper.running();

if (problems.length) {
  console.error("Provjera nije prošla:\n" + problems.join("\n\n"));
  process.exit(1);
}
console.log("No prerender warnings.");
process.exit(0);
