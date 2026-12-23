import { getTranslations } from "next-intl/server";
import { getSiteConfig } from "@/config/site";
import { buildPricing } from "@/lib/landing/pricing";
import { buildFaqItems } from "@/lib/landing/faq";

export async function Faq() {
  const t = await getTranslations("Landing");
  const { priceEur, trialDays } = buildPricing(getSiteConfig());
  const items = buildFaqItems(priceEur, trialDays);
  return (
    <section id="faq" aria-labelledby="faq-title" className="flex justify-center px-4 py-12 sm:px-8">
      <div className="w-full max-w-2xl">
        <h2 id="faq-title" className="text-center text-xl font-semibold">
          {t("faq.title")}
        </h2>
        <div className="mt-6 divide-y rounded-lg border">
          {items.map((item) => (
            <details key={item.key} className="group px-4" data-testid={`faq-item-${item.key}`}>
              <summary className="flex min-h-11 cursor-pointer list-none items-center font-medium focus-visible:outline focus-visible:outline-2">
                {t(`faq.items.${item.key}.q`)}
              </summary>
              <p className="pb-4 text-sm text-muted-foreground">{t(`faq.items.${item.key}.a`, item.values)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
