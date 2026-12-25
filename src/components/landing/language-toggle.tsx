"use client";

import { useLocale } from "next-intl";
import { useSetLocale } from "@/components/locale-switcher";
import { fromIntlLocale } from "@/i18n/config";

/** Jedno dugme jezika (AS-193): prikazuje jezik na koji prebacuje (EN na srpskom, SR na engleskom). */
export function LanguageToggle({ label }: { label: string }) {
  const target = fromIntlLocale(useLocale()) === "sr" ? "en" : "sr";
  const { pending, change } = useSetLocale();
  return (
    <button
      type="button"
      lang={target}
      aria-label={label}
      disabled={pending}
      onClick={() => change(target)}
      className="h-[46px] w-12 cursor-pointer rounded-xl border-[1.5px] border-brand-navy text-[15px] font-bold disabled:opacity-60"
    >
      {target.toUpperCase()}
    </button>
  );
}
