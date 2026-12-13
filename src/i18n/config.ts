export const locales = ["sr", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "sr";
export const LOCALE_COOKIE = "NEXT_LOCALE";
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
