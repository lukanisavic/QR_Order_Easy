import { getTranslations } from "next-intl/server";
import { HOW_IT_WORKS_STEPS } from "@/lib/landing/how-it-works";
import { HowItWorksAnimation } from "./how-it-works-animation";

export async function HowItWorks() {
  const t = await getTranslations("Landing");
  const steps = HOW_IT_WORKS_STEPS.map((s) => ({
    key: s.key,
    icon: s.icon,
    title: t(`howItWorks.steps.${s.key}.title`),
    description: t(`howItWorks.steps.${s.key}.description`),
  }));
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-title"
      className="flex flex-col items-center gap-8 px-4 py-16 sm:px-8"
    >
      <h2 id="how-it-works-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
        {t("howItWorks.title")}
      </h2>
      {/* Bez JavaScripta animacija se ne pokreće, pa koraci moraju ostati vidljivi (inline stil početnog stanja se nadjačava). */}
      <noscript>
        <style>{"[data-testid='how-it-works-steps'] > li { opacity: 1 !important; transform: none !important; }"}</style>
      </noscript>
      <HowItWorksAnimation steps={steps} />
    </section>
  );
}
