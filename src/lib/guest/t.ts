/**
 * Guest translation helper — always returns Serbian strings regardless of the
 * NEXT_LOCALE cookie. This satisfies AS-116 and AS-117: the guest menu is
 * always in Serbian and never shows a language switcher.
 *
 * Usage: import { gt } from "@/lib/guest/t";
 *        gt("basket") // "Korpa"
 */
import sr from "../../../messages/sr.json";

type GuestMessages = typeof sr.GuestMenu;

/** Returns the Serbian string for the given GuestMenu key. */
export function gt(key: keyof GuestMessages): string {
  return sr.GuestMenu[key];
}

/** Returns the full GuestMenu messages object for NextIntlClientProvider. */
export function getGuestMessages() {
  return sr.GuestMenu;
}
