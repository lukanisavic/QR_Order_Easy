import { getTranslations } from "next-intl/server";
import { getSiteConfig } from "@/config/site";
import { buildPricing } from "@/lib/landing/pricing";

export async function Pricing() {
  const t = await getTranslations("Landing");
  const { priceEur, trialDays, contacts } = buildPricing(getSiteConfig());
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="flex justify-center px-4 py-12 sm:px-8">
      <div className="w-full max-w-md rounded-lg border p-6 text-center">
        <h2 id="pricing-title" className="text-xl font-semibold">
          {t("pricing.title")}
        </h2>
        <p className="mt-4 text-4xl font-bold" data-testid="pricing-price">
          {priceEur ? t("pricing.price", { price: priceEur }) : t("pricing.priceOnRequest")}
        </p>
        <p className="mt-2 font-medium" data-testid="pricing-trial">
          {t("pricing.trial", { days: trialDays })}
        </p>
        <p className="mt-4 text-sm text-muted-foreground" data-testid="pricing-payment">
          {t("pricing.payment")}
        </p>
        {contacts.length > 0 && (
          <ul className="mt-3 flex flex-wrap justify-center gap-x-4 text-sm" aria-label={t("pricing.contactLabel")}>
            {contacts.map((c) => (
              <li key={c.key}>
                <a href={c.href} className="inline-flex min-h-11 items-center break-all underline underline-offset-2 focus-visible:outline focus-visible:outline-2">
                  {t(`pricing.channels.${c.key}`)}: {c.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
