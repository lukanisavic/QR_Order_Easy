import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { TRIAL_DAYS } from "@/lib/admin/venue-decision";
import { LANDING_ROUTES } from "@/lib/landing/nav";
import { GuestMenuScreen } from "./mock/guest-menu-screen";
import { PhoneFrame } from "./mock/phone-frame";
import { CONTAINER, CTA } from "./styles";

export async function LandingHero() {
  const t = await getTranslations("Landing");
  return (
    <section aria-labelledby="hero-title" className={`${CONTAINER} flex flex-wrap items-center gap-10 pb-[72px] pt-14`}>
      <div className="min-w-0 flex-[1_1_440px]">
        <h1 id="hero-title" className="text-[clamp(50px,7vw,92px)] font-extrabold leading-[0.98] tracking-[-0.035em]">
          <span className="block">{t("headline.scan")}</span> <span className="block">{t("headline.choose")}</span>{" "}
          <span className="block">{t("headline.order")}</span>
        </h1>
        <p className="mb-8 mt-[26px] max-w-[460px] text-[21px] leading-[1.45]">{t("subtitle")}</p>
        <div className="flex flex-wrap items-center gap-x-[22px] gap-y-3.5">
          <Link href={LANDING_ROUTES.register} className={CTA}>
            {t("cta")}
          </Link>
          <span className="text-[17px] font-medium">{t("heroTrial", { days: TRIAL_DAYS })}</span>
        </div>
      </div>
      <div className="relative flex min-w-0 flex-[1_1_440px] justify-center py-[34px]">
        <svg aria-hidden="true" viewBox="0 0 520 630" fill="none" stroke="#F2A01E" strokeWidth="30" strokeLinecap="round" className="absolute top-0 h-full max-w-full max-[479px]:hidden">
          <path d="M20 150V80A60 60 0 0 1 80 20H150M370 20H440A60 60 0 0 1 500 80V150M500 480V550A60 60 0 0 1 440 610H370M150 610H80A60 60 0 0 1 20 550V480" />
        </svg>
        <PhoneFrame label={t("mock.guestAlt")}>
          <GuestMenuScreen t={(k) => t(k)} />
        </PhoneFrame>
      </div>
    </section>
  );
}
