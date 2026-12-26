// F163: zajednički pomoćnik za žive testove protiv prave baze.
//  - liveOpts: opcije klijenta sa fetch-om koji ponavlja SAMO mrežne greške, i to samo zahtjeve koji se bezbjedno
//    ponavljaju: GET/HEAD, prijava (POST /auth/v1/token) i stvaranje korisnika (POST /auth/v1/admin/users, uz oporavak).
//    Upisi (POST/PATCH/DELETE na /rest/v1, rpc) se NE ponavljaju: zahtjev bez odgovora je mogao biti obrađen pa bi
//    ponavljanje udvostručilo upis ili sakrilo grešku. Umjesto toga imaju duži rok (WRITE_TIMEOUT_MS). Izuzetak (F229):
//    DELETE tokom čišćenja (inCleanup) ne može napraviti drugi red, pa se ponavlja. Ukupno trajanje je ograničeno (RETRY_BUDGET_MS).
//  - uniqueSuffix(): sufiks jedinstven po pokretanju (vrijeme + oznaka pokretanja + slučajni dio), pa se
//    imena/e-mailovi ne sudaraju sa ostacima ranijih ili istovremenih pokretanja.
//  - runTag(): oznaka pokretanja; globalTeardown njome briše SAMO sopstvene zaostale redove.
import { neverReachedServer, networkMessage, WRITE_MARK } from "./retry";

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const rnd = (n: number) => Array.from({ length: n }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join("");

/** Oznaka pokretanja (postavlja je globalSetup, nasljeđuju je radni procesi); rezervno nasumična po procesu. */
export function runTag(): string {
  return (process.env.TEST_RUN_TAG ||= rnd(3));
}

let seq = Math.floor(Math.random() * 1296);

/** Sufiks jedinstven po pozivu i po pokretanju; sadrži runTag() da bi se ostaci mogli prepoznati. */
export function uniqueSuffix(): string {
  seq = (seq + 1) % 1296; // brojač u procesu: dva poziva u istoj milisekundi se nikad ne poklapaju
  return `${Date.now().toString(36)}${runTag()}${seq.toString(36).padStart(2, "0")}`;
}

const RETRY_STATUS = new Set([502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type FetchFn = typeof fetch;

/** Ukupan rok svih pokušaja jednog poziva; mora stati unutar testTimeout/hookTimeout (60 s u vitest.config.mts). */
export const RETRY_BUDGET_MS = 40_000;

/** F229: rok upisa koji ima samo jedan pokušaj (priprema i čišćenje preko spore mreže padali su na 10 s). */
export const WRITE_TIMEOUT_MS = 30_000;
/** Rok pokušaja brisanja u čišćenju: kraći, da u RETRY_BUDGET_MS stanu dva pokušaja. */
const CLEANUP_DELETE_TIMEOUT_MS = 20_000;

let cleanupDepth = 0;

/** Sve što `run` radi je čišćenje test podataka (bez provjera ponašanja), pa se DELETE smije ponoviti. */
export async function inCleanup<T>(run: () => Promise<T>): Promise<T> {
  cleanupDepth++;
  try {
    return await run();
  } finally {
    cleanupDepth--;
  }
}

const urlOf = (input: Parameters<FetchFn>[0]) => (typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
const methodOf = (input: Parameters<FetchFn>[0], init?: RequestInit) => (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET") ?? "GET").toUpperCase();
const isCreateUser = (input: Parameters<FetchFn>[0], init?: RequestInit) => methodOf(input, init) === "POST" && new URL(urlOf(input)).pathname === "/auth/v1/admin/users";
const isCleanupDelete = (input: Parameters<FetchFn>[0], init?: RequestInit) =>
  cleanupDepth > 0 && methodOf(input, init) === "DELETE" && /^\/(rest\/v1\/(?!rpc\/)|auth\/v1\/admin\/users\/)/.test(new URL(urlOf(input)).pathname);
const isSignIn = (input: Parameters<FetchFn>[0], init?: RequestInit) => methodOf(input, init) === "POST" && new URL(urlOf(input)).pathname === "/auth/v1/token";

/** Da li je zahtjev bezbjedno ponoviti (nema popratnog učinka ili ga oporavak ispravlja). */
export function isSafeToRetry(input: Parameters<FetchFn>[0], init?: RequestInit): boolean {
  const m = methodOf(input, init);
  return m === "GET" || m === "HEAD" || isCreateUser(input, init) || isSignIn(input, init) || isCleanupDelete(input, init);
}

/** Oznaka odgovora oporavljenog korisnika. F168: nema liste u memoriji (globalTeardown radi u drugom procesu); svi test korisnici se čiste po e-mail pravilima i sufiksu pokretanja. */
export const RECOVERED_HEADER = "x-live-fixtures-recovered";

/**
 * Kada prvi pokušaj stvaranja korisnika padne na mreži a server ga ipak obradi, ponovljeni dobije 422 "već postoji".
 * Tada se korisnik ČITA sa servera (ne izmišlja se uspjeh servera): vraća se njegov pravi zapis, odgovor je JASNO označen
 * zaglavljem RECOVERED_HEADER, a čišćenje ide po e-mail pravilima globalTeardown-a. Ako korisnik nije pronađen, vraća se izvorno 422.
 */
async function recoverExistingUser(input: Parameters<FetchFn>[0], init: RequestInit | undefined, base: FetchFn, signal: AbortSignal): Promise<Response | null> {
  try {
    const url = new URL(urlOf(input));
    const email = (JSON.parse(String(init?.body ?? "{}")) as { email?: string }).email?.toLowerCase();
    if (!email) return null;
    for (let page = 1; page <= 20; page++) {
      const res = await base(`${url.origin}/auth/v1/admin/users?page=${page}&per_page=200`, { method: "GET", headers: init?.headers, signal });
      if (!res.ok) return null;
      const body = (await res.json()) as { users?: Array<{ email?: string }> };
      const found = body.users?.find((u) => u.email?.toLowerCase() === email);
      if (found) {
        return new Response(JSON.stringify(found), { status: 200, headers: { "content-type": "application/json", [RECOVERED_HEADER]: "existing-user" } });
      }
      if (!body.users || body.users.length < 200) return null;
    }
  } catch (e) {
    console.warn(`[live-fixtures] oporavak korisnika nije uspio, vraća se izvorni odgovor: ${e instanceof Error ? e.message : String(e)}`);
    return null;
  }
  return null;
}

function markWrite(e: unknown): Error {
  const msg = e instanceof Error ? e.message : String(e);
  const marked = new TypeError(`${WRITE_MARK} ${msg}`, { cause: (e as { cause?: unknown })?.cause ?? e });
  return marked;
}

const isTimeout = (e: unknown) => e instanceof Error && (e.name === "TimeoutError" || /aborted due to timeout/i.test(e.message));

/**
 * Svaki pokušaj ima svoj rok (zaglavljena veza se tretira kao mrežna greška), a svi pokušaji zajedno stanu u budgetMs,
 * pa jedan zaglavljen zahtjev ne potroši cijeli hook/test. Nebezbjedni zahtjevi (vidi isSafeToRetry) imaju tačno jedan pokušaj.
 */
export function makeRetryingFetch(base: FetchFn = fetch, attempts = 4, delayMs = 300, attemptTimeoutMs = 10_000, budgetMs = RETRY_BUDGET_MS, writeTimeoutMs = WRITE_TIMEOUT_MS): FetchFn {
  return async (input, init) => {
    const maxAttempts = isSafeToRetry(input, init) ? attempts : 1;
    const perAttemptMs = isCleanupDelete(input, init) ? Math.min(CLEANUP_DELETE_TIMEOUT_MS, writeTimeoutMs) : maxAttempts === 1 ? writeTimeoutMs : attemptTimeoutMs;
    const deadline = Date.now() + budgetMs;
    let hadNetworkError = false;
    for (let i = 0; i < maxAttempts; i++) {
      const last = i === maxAttempts - 1 || deadline - Date.now() <= 0;
      try {
        const timeout = AbortSignal.timeout(Math.max(1, Math.min(perAttemptMs, deadline - Date.now())));
        const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
        const res = await base(input, { ...init, signal });
        if (hadNetworkError && res.status === 422 && isCreateUser(input, init)) {
          const rec = await recoverExistingUser(input, init, base, timeout);
          if (rec) return rec;
        }
        if (!RETRY_STATUS.has(res.status) || last) return res;
      } catch (e) {
        if (init?.signal?.aborted || !(networkMessage(e) || isTimeout(e))) throw e;
        // F168: upis koji je mogao stići do servera se označava da ga retryNet ne ponovi (udvostručio bi red)
        if (maxAttempts === 1 && !neverReachedServer(e)) throw markWrite(e);
        if (last) throw e;
        hadNetworkError = true;
      }
      await sleep(Math.min(delayMs * (i + 1), Math.max(0, deadline - Date.now())));
    }
    throw new Error("unreachable");
  };
}

export const liveOpts = {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: makeRetryingFetch() },
};
