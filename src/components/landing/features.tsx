import { getTranslations } from "next-intl/server";
import { LANDING_FEATURES } from "@/lib/landing/features";
import { LANDING_ICONS } from "./icons";
import { StaffPanelMock } from "./mock/staff-panel";
import { CONTAINER, H2 } from "./styles";

export async function Features() {
  const t = await getTranslations("Landing");
  return (
    <section id="features" aria-labelledby="features-title" className="bg-white">
      <div className={`${CONTAINER} py-[100px]`}>
        <h2 id="features-title" className={H2}>
          {t("features.title")}
        </h2>
        <div className="mt-11 flex flex-wrap items-center gap-x-14 gap-y-11">
          <div className="min-w-0 flex-[1_1_520px]">
            <StaffPanelMock t={(k) => t(k)} />
          </div>
          <ul className="flex min-w-0 flex-[1_1_380px] flex-col gap-[22px]">
            {LANDING_FEATURES.map((f) => {
              const Icon = LANDING_ICONS[f.icon];
              return (
                <li key={f.key} data-feature={f.key} className="grid grid-cols-[34px_minmax(0,1fr)] gap-4">
                  <span className="pt-0.5 text-brand-orange-strong">
                    <Icon className="size-[30px]" />
                  </span>
                  <div>
                    <h3 className="text-[21px] font-bold leading-[1.3]">{t(`features.items.${f.key}.title`)}</h3>
                    <p className="mt-[3px] text-[17px] text-[#3c475a]">{t(`features.items.${f.key}.description`)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
