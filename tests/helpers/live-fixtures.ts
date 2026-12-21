// F163: zajednički pomoćnik za žive testove protiv prave baze.
//  - liveOpts: opcije klijenta sa fetch-om koji ponavlja SAMO mrežne greške (nikad ne ponavlja provjere,
//    jer se ponavlja samo transport: zahtjev koji nije dobio odgovor ili je gateway vratio 502/503/504).
//  - uniqueSuffix(): sufiks jedinstven po pokretanju (vrijeme + oznaka pokretanja + slučajni dio), pa se
//    imena/e-mailovi ne sudaraju sa ostacima ranijih ili istovremenih pokretanja.
//  - runTag(): oznaka pokretanja; globalTeardown njome briše SAMO sopstvene zaostale redove.
import { networkMessage } from "./retry";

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

/** Kada prvi pokušaj stvaranja korisnika padne na mreži a server ga ipak obradi, ponovljeni dobije 422 "već postoji". */
async function recoverExistingUser(input: Parameters<FetchFn>[0], init: RequestInit | undefined, base: FetchFn): Promise<Response | null> {
  try {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const email = (JSON.parse(String(init?.body ?? "{}")) as { email?: string }).email?.toLowerCase();
    if (!email) return null;
    for (let page = 1; page <= 20; page++) {
      const res = await base(`${url.origin}/auth/v1/admin/users?page=${page}&per_page=200`, { method: "GET", headers: init?.headers });
      if (!res.ok) return null;
      const body = (await res.json()) as { users?: Array<{ email?: string }> };
      const found = body.users?.find((u) => u.email?.toLowerCase() === email);
      if (found) return new Response(JSON.stringify(found), { status: 200, headers: { "content-type": "application/json" } });
      if (!body.users || body.users.length < 200) return null;
    }
  } catch {
    return null;
  }
  return null;
}

const isTimeout = (e: unknown) => e instanceof Error && (e.name === "TimeoutError" || /aborted due to timeout/i.test(e.message));

/** Svaki pokušaj ima svoj rok (zaglavljena veza se tretira kao mrežna greška), da jedan zaglavljen zahtjev ne potroši cijeli hook. */
export function makeRetryingFetch(base: FetchFn = fetch, attempts = 5, delayMs = 300, attemptTimeoutMs = 15_000): FetchFn {
  return async (input, init) => {
    let hadNetworkError = false;
    for (let i = 0; i < attempts; i++) {
      try {
        const timeout = AbortSignal.timeout(attemptTimeoutMs);
        const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
        const res = await base(input, { ...init, signal });
        if (hadNetworkError && res.status === 422 && String(typeof input === "string" ? input : input instanceof URL ? input.href : input.url).endsWith("/auth/v1/admin/users")) {
          const rec = await recoverExistingUser(input, init, base);
          if (rec) return rec;
        }
        if (!RETRY_STATUS.has(res.status) || i === attempts - 1) return res;
      } catch (e) {
        if (init?.signal?.aborted || !(networkMessage(e) || isTimeout(e)) || i === attempts - 1) throw e;
        hadNetworkError = true;
      }
      await sleep(delayMs * (i + 1));
    }
    throw new Error("unreachable");
  };
}

export const liveOpts = {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: makeRetryingFetch() },
};
