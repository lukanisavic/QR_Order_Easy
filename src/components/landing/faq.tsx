import { getTranslations } from "next-intl/server";
import { getSiteConfig } from "@/config/site";
import { buildPricing } from "@/lib/landing/pricing";
import { buildFaqItems } from "@/lib/landing/faq";
import { CONTAINER, H2 } from "./styles";

export async function Faq() {
  const t = await getTranslations("Landing");
  const { priceEur, trialDays } = buildPricing(getSiteConfig());
  const items = buildFaqItems(priceEur, trialDays);
  return (
    <section id="faq" aria-labelledby="faq-title" className={`${CONTAINER} flex flex-wrap gap-x-[70px] gap-y-10 py-[100px]`}>
      <h2 id="faq-title" className={`${H2} flex-[1_1_300px]`}>
        {t("faq.title")}
      </h2>
      <div className="min-w-0 flex-[2_1_560px]">
        {items.map((item) => (
          <details key={item.key} className="border-t-[1.5px] border-[#c3cad6]" data-testid={`faq-item-${item.key}`}>
            <summary className="cursor-pointer py-5 text-[21px] font-semibold">{t(`faq.items.${item.key}.q`)}</summary>
            <p className="mb-[22px] text-[18px] text-[#3c475a]">{t(`faq.items.${item.key}.a`, item.values)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
