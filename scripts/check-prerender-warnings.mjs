// Pokreće dev server, otvara rute i pada ako Next ispiše upozorenja o prerenderu
// (URL podaci van Suspense, Date.now bez connection(), neuspjela instant validacija).
import { spawn } from "node:child_process";

const PORT = process.env.CHECK_PORT ?? "3187";
const ROUTES = ["/prijava", "/prijava?next=/panel&registered=1", "/panel", "/osoblje", "/admin", "/na-cekanju", "/iskljucen"];
const PATTERN = /Route "[^"]*": |Date\.now|searchParams.*outside of|Could not validate `instant`|instant-shell/;

const server = spawn("npx", ["next", "dev", "-p", PORT], { shell: true, env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
let out = "";
server.stdout.on("data", (d) => (out += d));
server.stderr.on("data", (d) => (out += d));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitReady() {
  for (let i = 0; i < 120; i++) {
    try {
      await fetch(`http://localhost:${PORT}/prijava`, { redirect: "manual" });
      return;
    } catch {
      await sleep(1000);
    }
  }
  throw new Error("dev server did not start");
}

let code = 0;
try {
  await waitReady();
  for (const r of ROUTES) await fetch(`http://localhost:${PORT}${r}`, { redirect: "manual" });
  await sleep(3000);
  const bad = out.split("\n").filter((l) => PATTERN.test(l));
  if (bad.length) {
    console.error("Prerender warnings found:\n" + bad.join("\n"));
    code = 1;
  } else console.log("No prerender warnings.");
} catch (e) {
  console.error(e);
  code = 1;
} finally {
  if (process.platform === "win32") spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"]);
  else server.kill("SIGKILL");
}
process.exit(code);
