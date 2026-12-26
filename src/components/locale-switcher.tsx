"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import * as Sentry from "@sentry/nextjs";
import { useTransition } from "react";
import { toast } from "sonner";
import { setLocale } from "@/i18n/actions";
import { fromIntlLocale, locales, type Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";

/** Čuva izbor jezika i osvježava stranicu; koriste ga prekidač u panelima i dugme na početnoj. */
export function useSetLocale() {
  const t = useTranslations("LocaleSwitcher");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const change = (loc: Locale) =>
    startTransition(async () => {
      try {
        const res = await setLocale(loc);
        if (res.ok) router.refresh();
        else toast.error(t("error"));
      } catch (e) {
        // Neuspjelo spremanje jezika: ostaje trenutni jezik; Sentry dobija samo grešku, bez ličnih podataka.
        Sentry.captureException(e);
        toast.error(t("error"));
      }
    });
  return { pending, change };
}

/** `compact`: na telefonu SR/EN (puni naziv ostaje čitaču ekrana), da u zaglavlje stane i dugme „Meni“. */
export function LocaleSwitcher({ compact = false }: { compact?: boolean } = {}) {
  const current = fromIntlLocale(useLocale());
  const t = useTranslations("LocaleSwitcher");
  const { pending, change } = useSetLocale();

  return (
    <div role="group" aria-label={t("label")} className="flex gap-2">
      {locales.map((loc) => (
        <Button
          key={loc}
          size="sm"
          className={`h-11 min-w-11 text-sm ${compact ? "px-2.5 md:px-4" : "px-4"}`}
          variant={loc === current ? "default" : "outline"}
          aria-pressed={loc === current}
          disabled={pending}
          onClick={() => change(loc)}
        >
          {compact ? (
            <>
              <span className="max-md:sr-only">{t(loc)}</span>
              <span aria-hidden="true" className="uppercase md:hidden">
                {loc}
              </span>
            </>
          ) : (
            t(loc)
          )}
        </Button>
      ))}
    </div>
  );
}
