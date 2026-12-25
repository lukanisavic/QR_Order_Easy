import { guestRewritePath } from "@/lib/guest/address";

export const locales = ["sr", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "sr";
export const LOCALE_COOKIE = "NEXT_LOCALE";
/** Zaglavlje koje proxy postavlja samo za gostov meni (uvijek srpski); klijentska vrijednost se briše. */
export const GUEST_ROUTE_HEADER = "x-guest-route";

/** Putanja gostovog menija: /m, /m/... ili /<naziv-lokala>/<kod-stola> (F215). */
export function isGuestPath(pathname: string): boolean {
  return pathname === "/m" || pathname.startsWith("/m/") || guestRewritePath(pathname) !== null;
}
/** Jezik se pamti po uređaju: kolačić važi za cijeli sajt (path "/") godinu dana. */
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/** Nepoznata ili nedostajuća vrijednost kolačića daje srpski. */
export function resolveLocale(value: unknown): Locale {
  return isLocale(value) ? value : defaultLocale;
}

/**
 * BCP 47 oznaka za Intl formatiranje i `<html lang>`. Kolačić i ključ poruka
 * ostaju `sr`, ali `sr` je u CLDR-u ćirilica, pa formatiranje koristi `sr-Latn`.
 */
export function toIntlLocale(locale: Locale): string {
  return locale === "sr" ? "sr-Latn" : locale;
}

/** Obrnuto od toIntlLocale: `sr-Latn` -> `sr`; nepoznato -> zadani jezik. */
export function fromIntlLocale(value: string): Locale {
  return resolveLocale(value === "sr-Latn" ? "sr" : value);
}
