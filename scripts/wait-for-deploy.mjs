// Čeka da produkcijski /api/version vrati očekivani commit (Vercel objavljuje svaki push na main sam).
import { pathToFileURL } from "node:url";

export async function waitForSha({
  site,
  sha,
  timeoutMs = 900_000,
  intervalMs = 15_000,
  fetchImpl = fetch,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  now = Date.now,
  log = console.log,
}) {
  if (!site || !sha) throw new Error("waitForSha: site i sha su obavezni");
  const url = `${site.replace(/\/$/, "")}/api/version`;
  const deadline = now() + timeoutMs;
  for (;;) {
    let seen;
    try {
      const res = await fetchImpl(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
      seen = res.ok ? (await res.json()).sha : `HTTP ${res.status}`;
    } catch (err) {
      seen = `greška: ${err instanceof Error ? err.message : String(err)}`;
    }
    if (seen === sha) return true;
    if (now() >= deadline) {
      log(`Isteklo vrijeme: ${url} i dalje vraća ${seen}, očekivan ${sha}`);
      return false;
    }
    log(`Čekam objavu ${sha}; trenutno: ${seen}`);
    await sleep(intervalMs);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ok = await waitForSha({ site: process.env.NEXT_PUBLIC_SITE_URL, sha: process.env.EXPECTED_SHA });
  process.exit(ok ? 0 : 1);
}
