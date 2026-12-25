import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/brand/logo";
import { CONTAINER } from "./styles";

/** Podnožje: logo i napomena da aplikacija ne zamjenjuje kasu (AS-007). */
export async function Disclaimer() {
  const t = await getTranslations("Landing");
  return (
    <footer className="bg-brand-navy text-white">
      <div className={`${CONTAINER} flex flex-wrap items-center justify-between gap-x-[60px] gap-y-6 py-11`}>
        <Logo variant="dark" size={60} />
        <section id="disclaimer" aria-label={t("disclaimer.title")} className="min-w-0 flex-[0_1_620px]">
          <p className="text-[16px] text-brand-navy-muted">{t("disclaimer.text")}</p>
        </section>
      </div>
    </footer>
  );
}
