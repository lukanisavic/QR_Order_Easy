import { getTranslations } from "next-intl/server";
import { HOW_IT_WORKS_STEPS } from "@/lib/landing/how-it-works";
import { HowItWorksAnimation } from "./how-it-works-animation";
import { PhoneFrame } from "./mock/phone-frame";
import { QrScreen } from "./mock/qr-screen";
import { CONTAINER, H2 } from "./styles";

export async function HowItWorks() {
  const t = await getTranslations("Landing");
  const steps = HOW_IT_WORKS_STEPS.map((s) => ({
    key: s.key,
    title: t(`howItWorks.steps.${s.key}.title`),
    description: t(`howItWorks.steps.${s.key}.description`),
  }));
  return (
    <section id="how-it-works" aria-labelledby="how-it-works-title" className={`${CONTAINER} py-[100px]`}>
      <h2 id="how-it-works-title" className={H2}>
        {t("howItWorks.title")}
      </h2>
      {/* Bez JavaScripta animacija se ne pokreće, pa koraci moraju ostati vidljivi (inline stil početnog stanja se nadjačava). */}
      <noscript>
        <style>{"[data-testid='how-it-works-steps'] > li { opacity: 1 !important; transform: none !important; }"}</style>
      </noscript>
      <div className="mt-12 flex flex-wrap items-center justify-center gap-x-[90px] gap-y-12">
        <PhoneFrame label={t("mock.qrAlt")}>
          <QrScreen t={(k) => t(k)} />
        </PhoneFrame>
        <HowItWorksAnimation steps={steps} />
      </div>
    </section>
  );
}
