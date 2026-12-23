"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import * as Sentry from "@sentry/nextjs";
import { useTransition } from "react";
import { toast } from "sonner";
import { setLocale } from "@/i18n/actions";
import { fromIntlLocale, locales } from "@/i18n/config";
import { Button } from "@/components/ui/button";

export function LocaleSwitcher() {
  const current = fromIntlLocale(useLocale());
  const t = useTranslations("LocaleSwitcher");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div role="group" aria-label={t("label")} className="flex gap-2">
      {locales.map((loc) => (
        <Button
          key={loc}
          size="sm"
          className="h-11 min-w-11 px-4 text-sm"
          variant={loc === current ? "default" : "outline"}
          aria-pressed={loc === current}
          disabled={pending}
          onClick={() =>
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
            })
          }
        >
          {t(loc)}
        </Button>
      ))}
    </div>
  );
}
