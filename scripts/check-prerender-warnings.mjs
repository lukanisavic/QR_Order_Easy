// Provjera prerender upozorenja (URL podaci van Suspense, Date.now bez connection(), neuspjela instant validacija).
// 1) skenira izlaz `next build`; 2) pokreće dev server i otvara rute anonimno I prijavljen (vlasnik, osoblje, superadmin).
// Pada na: zauzet port (IPv4 i IPv6), tijelo odgovora sa Next error-boundary oznakama (i uz 200), `⨯`/Error: redove u dev izlazu, izlazak dev servera prije spremnosti, bilo koji 5xx, upozorenja u build/dev izlazu.
// Na kraju čeka da se cijelo stablo procesa ugasi (nema zaostalog `next dev`).
import { spawn } from "node:child_process";
import nextEnv from "@next/env";
import { portInUse, scanBody, scanOutput } from "./prerender-checks.mjs";

nextEnv.loadEnvConfig(process.cwd());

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
  const users = [];
  let venueId;
  const browser = await chromium.launch();
  try {
    const v = await admin.from("venues").insert({ name: `test-prerender-${sfx}`, status: "active" }).select("id").single();
    if (v.error) throw v.error;
    venueId = v.data.id;
    const mk = async (tag, role, vid) => {
      const email = `test-prerender-${tag}-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: "Lozinka-123", email_confirm: true });
      if (c.error) throw c.error;
      users.push(c.data.user.id);
      const p = await admin.from("profiles").insert({ id: c.data.user.id, role, username: `test.pre${tag}.${sfx}`.slice(0, 30), venue_id: vid, display_name: tag });
      if (p.error) throw p.error;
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
      await page.getByLabel("Lozinka").fill("Lozinka-123");
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await page.waitForURL(home, { timeout: 60_000 });
      for (const r of routes) await hit(r, ctx, `prijavljen(${email.split("-")[2]})`);
      await ctx.close();
    }
  } catch (e) {
    problems.push(`prijavljene rute: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    await browser.close();
    for (const id of users) await admin.from("profiles").delete().eq("id", id);
    for (const id of users) await admin.auth.admin.deleteUser(id);
    if (venueId) await admin.from("venues").delete().eq("id", venueId);
  }
}

let dev;
let build;
const cleanup = async (sig) => {
  if (dev) await killTree(dev);
  if (build) await killTree(build);
  process.exit(sig === "SIGINT" ? 130 : 143);
};
process.on("SIGINT", () => void cleanup("SIGINT"));
process.on("SIGTERM", () => void cleanup("SIGTERM"));
try {
  if (await portInUse(PORT)) throw new Error(`Port ${PORT} je već zauzet; zaustavi taj proces ili postavi CHECK_PORT.`);

  if (!process.env.CHECK_SKIP_BUILD) {
    build = start(["build"]);
    const code = await build.done;
    if (code !== 0) problems.push(`next build je pao (exit ${code}):\n${build.out.slice(-2000)}`);
    warn(build.out, "next build");
  }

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

if (problems.length) {
  console.error("Provjera nije prošla:\n" + problems.join("\n\n"));
  process.exit(1);
}
console.log("No prerender warnings.");
process.exit(0);
