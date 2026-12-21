// Zajednički helper za žive suite-ove: ponavlja SAMO setup/seed pozive kada padnu na mrežnoj grešci.
// Ne koristiti oko samih provjera (assert-a).
const NETWORK = /fetch failed|ECONNRESET|ETIMEDOUT|ECONNREFUSED|EAI_AGAIN|UND_ERR|socket hang up|network/i;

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
      if (!networkMessage(err)) return res;
      last = res;
    } catch (e) {
      if (!networkMessage(e)) throw e;
      last = e;
    }
    await new Promise((r) => setTimeout(r, delayMs * (i + 1)));
  }
  if (last instanceof Error || !last || typeof last !== "object" || !("error" in last)) throw last;
  return last as T;
}
