/**
 * Layout za gostov meni (/m/[token]).
 *
 * AS-116: Sav tekst interfejsa menija za gosta je na srpskom.
 * AS-117: Meni za gosta nema prekidač jezika.
 *
 * Ovaj layout IGNORIRA kolačić NEXT_LOCALE i uvijek koristi srpski.
 * NextIntlClientProvider ovdje preklapa provajder iz root layouta
 * za sve klijentske komponente unutar /m/*.
 */
import { NextIntlClientProvider } from "next-intl";
import sr from "../../../messages/sr.json";
import { GuestDecor } from "@/components/guest/decor";

export const metadata = {
  title: "Meni",
};

export default function GuestLayout({ children }: { children: React.ReactNode }) {
  return (
    // lang is already set in root layout; nested NextIntlClientProvider overrides
    // locale context for all client components inside /m routes
    <NextIntlClientProvider locale="sr-Latn" messages={{ GuestMenu: sr.GuestMenu }} timeZone="Europe/Podgorica">
      {/* F216: svijetla tema menija za sve ekrane gosta; --guest-nav je visina donje trake */}
      <div className="theme-guest relative isolate w-full flex-1 [--guest-nav:calc(78px+env(safe-area-inset-bottom))]">
        <GuestDecor />
        {children}
      </div>
    </NextIntlClientProvider>
  );
}
