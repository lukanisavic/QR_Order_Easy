// F060: čista logika istorije posluženih porudžbina (AS-137). Bez importa servera, sigurno za klijent i testove.
import type { StaffOrder } from "./orders";

export const HISTORY_DAYS = 7;
export const HISTORY_PAGE_SIZE = 30;
const DAY_MS = 86_400_000;

export type HistoryOrder = StaffOrder & { served_at: string; served_by_name?: string | null };

/** Stabilan ključ za sljedeću stranicu: (served_at, id) zadnjeg prikazanog reda; vrijednost se vraća bazi nepromijenjena. */
export type HistoryCursor = { served_at: string; id: string };

/** Početak prozora od 7 dana (klizno od sada), kao ISO string. Računa se jednom po otvaranju liste. */
export function historyCutoff(nowMs: number): string {
  return new Date(nowMs - HISTORY_DAYS * DAY_MS).toISOString();
}

/** Početak prozora od 7 dana računat od trenutnog vremena. */
export function currentHistoryCutoff(): string {
  return historyCutoff(Date.now());
}

/** Uslov za PostgREST `or`: redovi strogo iza kursora u redoslijedu (served_at desc, id desc). */
export function cursorFilter(cursor: HistoryCursor): string {
  const s = `"${cursor.served_at}"`;
  return `served_at.lt.${s},and(served_at.eq.${s},id.lt."${cursor.id}")`;
}

/** Dodaje sljedeću stranicu na kraj liste; porudžbine koje su već prikazane se preskaču (bez duplikata). */
export function appendPage(list: readonly HistoryOrder[], page: readonly HistoryOrder[]): HistoryOrder[] {
  const seen = new Set(list.map((o) => o.id));
  const out = [...list];
  for (const o of page) {
    if (seen.has(o.id)) continue;
    seen.add(o.id);
    out.push(o);
  }
  return out;
}

export function cursorOf(order: HistoryOrder): HistoryCursor {
  return { served_at: order.served_at, id: order.id };
}

const TZ = "Europe/Podgorica";

/** „20.12.2026 14:05“ u vremenskoj zoni lokala (Europe/Podgorica), kao u ostatku koda. */
export function formatServedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const p = (type: string) => parts.find((x) => x.type === type)?.value ?? "";
  return `${p("day")}.${p("month")}.${p("year")} ${p("hour")}:${p("minute")}`;
}
