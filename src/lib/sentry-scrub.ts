/**
 * F202 (AS-167): čišćenje ličnih podataka iz svega što ide u Sentry (događaji, spanovi, breadcrumbs).
 * Druga linija odbrane uz `dataCollection` u `sentry.ts`: tijelo zahtjeva, kolačići, IP, korisnik i query stringovi
 * ne smiju izaći ni ako SDK (ili nova verzija) ipak počne da ih skuplja.
 */

/** Ključevi koji se brišu gdje god se nađu (porede se malim slovima). */
const DROP_KEYS = new Set([
  "cookie", "cookies", "set-cookie", "authorization", "apikey", "x-probe-token",
  "password", "identifier", "username", "email",
  "ip", "ip_address", "client.address", "client.ip", "http.client_ip", "network.peer.address",
  "net.peer.ip", "net.sock.peer.addr", "x-forwarded-for", "x-real-ip",
  "query_string", "url.query", "url.fragment", "http.query", "http.fragment",
  "body", "request_body", "request.body", "details",
]);
const DROP_PREFIXES = ["http.request.header.", "http.response.header.", "http.request.body", "http.response.body", "user."];

/** Jedina zaglavlja koja ostaju uz događaj. */
const KEPT_HEADERS = new Set(["user-agent", "content-type", "accept-language"]);

/** Dijelovi događaja koji opisuju kod, ne korisnika: putanje fajlova moraju ostati netaknute zbog source mapa. */
const UNTOUCHED = new Set(["debug_meta", "sdk", "modules", "sdkProcessingMetadata"]);

export function scrubString(value: string): string {
  return (
    value
      // query i fragment iz adresa (Supabase filtri nose korisničko ime, npr. ?username=eq.marko)
      .replace(/((?:https?:\/\/|\/)[^\s"'`?#]*)[?#][^\s"'`)\]]*/g, "$1")
      .replace(/\b([a-z_]+)=(eq|neq|like|ilike)\.[^&\s"']+/g, "$1=$2.[Filtered]")
      // Postgres: "Key (username)=(marko) already exists."
      .replace(/(Key \([^)]*\)=)\([^)]*\)/g, "$1([Filtered])")
      .replace(/[A-Za-z0-9._%+-]+(?:@|%40)[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
      // QR token stola daje pristup naručivanju; ruta je dovoljna za otklanjanje grešaka
      .replace(/\/m\/(?!\[)[^/\s"'?#]+/g, "/m/[token]")
      // F215: isti kod u adresi /<naziv-lokala>/<kod>; nastavak fajla (.js) znači da to nije kod nego putanja koda
      .replace(/\/(?!m\/)([^/\s"'?#]+)\/[0-9A-Za-z]{22}(?![0-9A-Za-z_-]|\.[0-9A-Za-z])/g, "/$1/[token]")
  );
}

function scrubValue(value: unknown, seen: WeakSet<object>): unknown {
  if (typeof value === "string") return scrubString(value);
  if (value === null || typeof value !== "object" || seen.has(value)) return value;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, i) => (value[i] = scrubValue(item, seen)));
    return value;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const lower = key.toLowerCase();
    if (UNTOUCHED.has(key)) continue;
    if (DROP_KEYS.has(lower) || DROP_PREFIXES.some((p) => lower.startsWith(p))) delete record[key];
    else if (key === "stacktrace") scrubFrames(record[key]);
    else record[key] = scrubValue(record[key], seen);
  }
  return record;
}

const SCRIPT_FILE = /\.[cm]?[jt]sx?$/i;

/** Putanja skripte ostaje znak po znak ista (source mape); adresa stranice (inline skripta) se čisti kao svaka druga. */
function scrubFramePath(path: string): string {
  return SCRIPT_FILE.test(path.replace(/[?#].*$/, "")) ? path : scrubString(path);
}

type Frame = { vars?: unknown; filename?: unknown; abs_path?: unknown };

/**
 * Lokalne varijable u okvirima steka mogu sadržati lozinku, a `filename`/`abs_path` adresu menija s kodom stola (F224).
 * Ostatak steka (funkcija, red, kolona, izvorni kod) ostaje.
 */
function scrubFrames(stacktrace: unknown) {
  const frames = (stacktrace as { frames?: Frame[] } | undefined)?.frames;
  for (const frame of frames ?? []) {
    delete frame.vars;
    if (typeof frame.filename === "string") frame.filename = scrubFramePath(frame.filename);
    if (typeof frame.abs_path === "string") frame.abs_path = scrubFramePath(frame.abs_path);
  }
}

/** Za događaje (beforeSend). Mijenja i vraća isti objekat. */
export function scrubEvent<T extends object>(event: T): T {
  const e = event as { request?: Record<string, unknown>; user?: unknown };
  delete e.user;
  if (e.request) {
    delete e.request.data;
    delete e.request.env;
    const headers = e.request.headers as Record<string, unknown> | undefined;
    if (headers) {
      e.request.headers = Object.fromEntries(Object.entries(headers).filter(([k]) => KEPT_HEADERS.has(k.toLowerCase())));
    }
  }
  return scrubValue(event, new WeakSet()) as T;
}

/** Za spanove (beforeSendSpan): ime, atributi i linkovi. */
export function scrubSpan<T extends object>(span: T): T {
  return scrubValue(span, new WeakSet()) as T;
}

/** Za breadcrumbs (beforeBreadcrumb): argumenti console poziva se ne šalju jer mogu biti bilo šta. */
export function scrubBreadcrumb<T extends { category?: string; data?: Record<string, unknown> }>(breadcrumb: T): T {
  if (breadcrumb.category === "console" && breadcrumb.data) delete breadcrumb.data.arguments;
  return scrubValue(breadcrumb, new WeakSet()) as T;
}
