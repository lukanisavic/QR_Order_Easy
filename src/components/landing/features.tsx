import { getTranslations } from "next-intl/server";
import { LANDING_FEATURES } from "@/lib/landing/features";
import { LANDING_ICONS } from "./icons";

export async function Features() {
  const t = await getTranslations("Landing");
  return (
    <section
      id="features"
      aria-labelledby="features-title"
      className="flex flex-col items-center gap-8 px-4 py-16 sm:px-8"
    >
      <h2 id="features-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
        {t("features.title")}
      </h2>
      <ul className="grid w-full max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LANDING_FEATURES.map((f) => {
          const Icon = LANDING_ICONS[f.icon];
          return (
            <li key={f.key} data-feature={f.key} className="flex flex-col gap-2 rounded-lg border p-5">
              <Icon className="size-7" />
              <h3 className="font-semibold">{t(`features.items.${f.key}.title`)}</h3>
              <p className="text-sm text-muted-foreground">{t(`features.items.${f.key}.description`)}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
