import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getSiteConfig } from "@/config/site";
import { LANDING_ROUTES } from "@/lib/landing/nav";
import { buildPricing } from "@/lib/landing/pricing";
import { CONTAINER, CTA, H2 } from "./styles";

export async function Pricing() {
  const t = await getTranslations("Landing");
  const { priceEur, trialDays } = buildPricing(getSiteConfig());
  return (
    <section id="pricing" aria-label={t("pricing.title")} className="bg-brand-navy text-white">
      <div className={`${CONTAINER} flex flex-wrap items-center justify-between gap-10 py-[90px]`}>
        <div className="min-w-0 flex-[1_1_420px]">
          <h2 className={H2}>{t("pricing.heading")}</h2>
          <p className="mt-5 max-w-[500px] text-[19px] text-brand-navy-muted" data-testid="pricing-payment">
            {t("pricing.payment")}
          </p>
        </div>
        <div className="min-w-0 flex-[0_1_420px]">
          <p className="flex flex-wrap items-baseline gap-x-3" data-testid="pricing-price">
            {priceEur ? (
              <>
                <span className="text-[104px] font-extrabold leading-none tracking-[-0.04em] text-brand-orange">{t("pricing.amount", { price: priceEur })}</span>{" "}
                <span className="text-[24px] font-medium">{t("pricing.period")}</span>
              </>
            ) : (
              <span className="text-[44px] font-extrabold leading-tight text-brand-orange">{t("pricing.priceOnRequest")}</span>
            )}
          </p>
          <p className="mb-[26px] mt-3.5 text-[21px] font-semibold" data-testid="pricing-trial">
            {t("pricing.trial", { days: trialDays })}
          </p>
          <Link href={LANDING_ROUTES.register} className={CTA}>
            {t("cta")}
          </Link>
        </div>
      </div>
    </section>
  );
}
