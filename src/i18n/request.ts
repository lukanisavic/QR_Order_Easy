import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { GUEST_ROUTE_HEADER, LOCALE_COOKIE, resolveLocale, toIntlLocale } from "./config";

export default getRequestConfig(async () => {
  const store = await cookies();
  // F155 (AS-116/AS-117): gostov meni (/m/* i /<lokal>/<kod>) je uvijek na srpskom, bez obzira na kolačić (html lang, 404, toast oznaka).
  const guestRoute = (await headers()).get(GUEST_ROUTE_HEADER) === "1";
  const locale = guestRoute ? "sr" : resolveLocale(store.get(LOCALE_COOKIE)?.value);
  return { locale: toIntlLocale(locale), messages: (await import(`../../messages/${locale}.json`)).default };
});
