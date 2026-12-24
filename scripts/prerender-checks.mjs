// Čiste pomoćne funkcije za check-prerender-warnings.mjs (izdvojene da se mogu testirati).
import net from "node:net";

export const PATTERN = /Route "[^"]*": |Date\.now|searchParams.*outside of|Could not validate `instant`|instant-shell/;

/** Oznake koje Next ubacuje u HTML kad greška probije error boundary (i kad je zaglavlje već poslano kao 200). */
export const BODY_ERROR_MARKERS = ["__next_error__", "Application error: a server-side exception", "NEXT_HTTP_ERROR_FALLBACK;500", "Internal Server Error"];

/** Greške u izlazu dev servera: `⨯` redovi, "Error:" i "unhandledRejection". */
export const DEV_ERROR_PATTERN = /⨯|(^|\s)(?:Unhandled Runtime )?Error:|unhandledRejection|Uncaught Exception/;

/** Vraća listu pronađenih oznaka greške u tijelu odgovora (prazna lista = čisto). */
export function scanBody(body) {
  return BODY_ERROR_MARKERS.filter((m) => body.includes(m));
}

/** Vraća redove izlaza koji liče na grešku ili prerender upozorenje. */
export function scanOutput(out) {
  const lines = out.split("\n");
  return {
    prerender: lines.filter((l) => PATTERN.test(l)),
    errors: lines.filter((l) => DEV_ERROR_PATTERN.test(l)),
  };
}

function probe(port, host) {
  return new Promise((resolve) => {
    const s = net.connect({ port, host });
    s.once("connect", () => (s.destroy(), resolve(true)));
    s.once("error", () => resolve(false));
  });
}

/** Port je zauzet ako bilo ko sluša na IPv4 (127.0.0.1) ILI IPv6 (::1) petlji. */
export async function portInUse(port, hosts = ["127.0.0.1", "::1"]) {
  const results = await Promise.all(hosts.map((h) => probe(port, h)));
  return results.some(Boolean);
}
