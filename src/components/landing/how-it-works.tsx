import { getTranslations } from "next-intl/server";
import { HOW_IT_WORKS_STEPS } from "@/lib/landing/how-it-works";
import { HowItWorksAnimation } from "./how-it-works-animation";
import { CartScreen } from "./mock/cart-screen";
import { GuestListScreen } from "./mock/guest-list-screen";
import { QrScreen } from "./mock/qr-screen";
import { StaffPhoneScreen } from "./mock/staff-phone-screen";
import type { MockT } from "./mock/types";
import { CONTAINER, H2 } from "./styles";

export async function HowItWorks() {
  const t = await getTranslations("Landing");
  const mt: MockT = (k) => t(k);
  const screens = {
    scan: { label: t("mock.qrAlt"), screen: <QrScreen t={mt} /> },
    choose: { label: t("mock.chooseAlt"), screen: <GuestListScreen t={mt} /> },
    order: { label: t("mock.orderAlt"), screen: <CartScreen t={mt} /> },
    receive: { label: t("mock.receiveAlt"), screen: <StaffPhoneScreen t={mt} /> },
  };
  const steps = HOW_IT_WORKS_STEPS.map((s) => ({
    key: s.key,
    title: t(`howItWorks.steps.${s.key}.title`),
    description: t(`howItWorks.steps.${s.key}.description`),
    screenLabel: screens[s.key].label,
    screen: screens[s.key].screen,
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
      <HowItWorksAnimation steps={steps} />
    </section>
  );
}
