/**
 * F230 (AS-119): gdje je otišlo vrijeme prvog gosta na hladnom serveru, u istom redu loga kao rpc/imageCheck.
 * Samo brojke: bez tokena, adresa i naziva.
 *
 * start=cold  prvi zahtjev menija na ovoj instanci funkcije; start=warm svaki sljedeći
 * up          koliko je proces postojao kad je zahtjev počeo (pokretanje funkcije i učitavanje modula)
 * init        trajanje register() iz src/instrumentation.ts (Sentry i provjere env-a)
 * conn        otvaranje nove veze prema bazi (DNS, TCP, TLS) tokom zahtjeva; "reused" kad je veza već postojala
 */
import { subscribe } from "node:diagnostics_channel";

type ConnectMessage = { connectParams: { hostname: string } };

let requests = 0;
let connects: number[] = [];
const pending = new Map<string, number>();

// undici (Node fetch) javlja otvaranje veze na ovim kanalima: https://undici.nodejs.org/#/docs/api/DiagnosticsChannel
subscribe("undici:client:beforeConnect", (message) => {
  pending.set((message as ConnectMessage).connectParams.hostname, performance.now());
});
subscribe("undici:client:connected", (message) => {
  const host = (message as ConnectMessage).connectParams.hostname;
  const started = pending.get(host);
  if (started === undefined || host !== databaseHost()) return;
  connects.push(Math.round(performance.now() - started));
});

function databaseHost(): string | null {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return null;
  }
}

/** Pozvati na početku zahtjeva; vraćena funkcija daje dio reda loga kad su pozivi bazi gotovi. */
export function startGuestTiming(): () => string {
  const cold = requests++ === 0;
  const up = Math.round(process.uptime() * 1000);
  const from = connects.length;
  return () => {
    const made = connects.slice(from);
    // ne raste bez granice na instanci koja dugo živi
    if (connects.length > 100) connects = [];
    const init = (globalThis as { __serverInitMs?: number }).__serverInitMs;
    return `start=${cold ? "cold" : "warm"} up=${up}ms init=${init === undefined ? "?" : `${init}ms`} conn=${made.length ? `${Math.max(...made)}ms` : "reused"}`;
  };
}
