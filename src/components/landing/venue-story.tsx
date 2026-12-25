import { getTranslations } from "next-intl/server";
import { VenueStage } from "./venue-stage";

/** Stolovi na crtežu; redoslijed prati SceneLayout.tables (lib/landing/scene.ts). */
const TABLES = ["t1", "t2", "t3", "t4"] as const;

/** Tamnoplava sekcija „prije / sa aplikacijom“ sa animacijom lokala (AS-191, AS-195). */
export async function VenueStory() {
  const t = await getTranslations("Landing");
  const copy = (k: "before" | "after") => ({ label: t(`venue.${k}Label`), title: t(`venue.${k}Title`), text: t(`venue.${k}Text`) });
  return (
    <section data-testid="venue-story" className="overflow-hidden bg-brand-navy text-white">
      <VenueStage
        copy={{ before: copy("before"), after: copy("after") }}
        bubbles={TABLES.map((k) => ({ call: t(`venue.tables.${k}.call`), ordered: t(`venue.tables.${k}.ordered`) }))}
        groupLabel={t("venue.choose")}
      />
    </section>
  );
}
