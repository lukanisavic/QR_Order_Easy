import { getTranslations } from "next-intl/server";
import { CONTAINER } from "./styles";

/** Tamnoplava sekcija „prije / sa aplikacijom“ (AS-191). F212 joj dodaje animaciju lokala. */
export async function VenueStory() {
  const t = await getTranslations("Landing");
  return (
    <section data-testid="venue-story" className="bg-brand-navy text-white">
      <div className={`${CONTAINER} flex flex-wrap gap-x-20 gap-y-14 py-[90px]`}>
        {(["before", "after"] as const).map((k) => (
          <div key={k} className={`min-w-0 flex-[1_1_340px] border-t-4 pt-6 ${k === "after" ? "border-brand-orange" : "border-[#4a5870]"}`}>
            <p className={`mb-3 text-[16px] font-bold ${k === "after" ? "text-brand-orange" : "text-brand-navy-muted"}`}>{t(`venue.${k}Label`)}</p>
            <h2 className="text-[clamp(30px,3.6vw,46px)] font-bold leading-[1.05] tracking-[-0.025em]">{t(`venue.${k}Title`)}</h2>
            <p className="mt-5 text-[20px] text-brand-navy-muted">{t(`venue.${k}Text`)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
