// Zajednički helper za žive suite-ove: ponavlja SAMO setup/seed pozive kada padnu na mrežnoj grešci.
// Ne koristiti oko samih provjera (assert-a).
// F167: sužen izraz; goli „network“ i svaki UND_ERR su hvatali i greške koje nisu mrežne (npr. neispravan argument).
const NETWORK = /fetch failed|ECONNRESET|ETIMEDOUT|ECONNREFUSED|EAI_AGAIN|UND_ERR_(?:CONNECT_TIMEOUT|SOCKET|HEADERS_TIMEOUT|BODY_TIMEOUT)|socket hang up/i;

/**
 * F168: oznaka koju sloj fetch-a stavlja na mrežnu grešku NEBEZBJEDNOG zahtjeva (upis) kad nije sigurno da zahtjev
 * nije stigao do servera (npr. ECONNRESET, timeout). Takav upis retryNet NE ponavlja (udvostručio bi red ili sakrio grešku).
 */
export const WRITE_MARK = "[write-not-retried]";

/** Zahtjev je sigurno propao prije slanja (server ga nikad nije vidio), pa je ponavljanje bezbjedno i za upis. */
export function neverReachedServer(v: unknown): boolean {
  if (!v || typeof v !== "object") return false;
  const e = v as { message?: unknown; cause?: { code?: unknown; message?: unknown } };
  return /ECONNREFUSED|EAI_AGAIN|ENOTFOUND|UND_ERR_CONNECT_TIMEOUT/.test(`${String(e.cause?.code ?? "")} ${String(e.cause?.message ?? "")} ${String(e.message ?? "")}`);
}

/** Greška (ili supabase-js rezultat sa greškom) označena kao upis koji se ne smije ponoviti. */
export function isWriteNotRetried(v: unknown): boolean {
  if (!v || typeof v !== "object") return false;
  const e = v as { message?: unknown; details?: unknown };
  return String(e.message ?? "").includes(WRITE_MARK) || String(e.details ?? "").includes(WRITE_MARK);
}

export function networkMessage(v: unknown): boolean {
  if (!v || typeof v !== "object") return false;
  const e = v as { message?: unknown; cause?: { message?: unknown; code?: unknown } };
  return NETWORK.test(String(e.message ?? "")) || NETWORK.test(String(e.cause?.message ?? "")) || NETWORK.test(String(e.cause?.code ?? ""));
}

export async function retryNet<T>(fn: () => PromiseLike<T> | T, attempts = 4, delayMs = 400): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fn();
      const err = res && typeof res === "object" ? (res as { error?: unknown }).error : null;
      if (!networkMessage(err) || isWriteNotRetried(err)) return res;
      last = res;
    } catch (e) {
      if (!networkMessage(e) || isWriteNotRetried(e)) throw e;
      last = e;
    }
    await new Promise((r) => setTimeout(r, delayMs * (i + 1)));
  }
  if (last instanceof Error || !last || typeof last !== "object" || !("error" in last)) throw last;
  return last as T;
}
