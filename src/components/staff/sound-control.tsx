"use client";
/**
 * F054/F055: kontrola zvuka (AS-126, AS-127, AS-128). Tri jasna stanja:
 * zvuk radi (isključi + jačina), zaposleni ga je isključio (pamti se), browser ga blokira (dugme „Uključi zvuk“).
 * F218: neaktivan zvuk je upadljiva narandžasta traka; aktivan je mirna traka (od xl uz naslov, kad je `floating`).
 */
import { useTranslations } from "next-intl";
import { useStaffOrdersOptional } from "@/components/staff/staff-orders-provider";
import { StaffIcon } from "@/components/staff/icons";
import { BTN_PRIMARY, PLAIN_BUTTON } from "@/components/staff/ui";

/** F167: probni zvuk samo poslije tipki koje stvarno mijenjaju jačinu (ne poslije Tab-a ili Shift-a). */
export const VOLUME_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);

const INACTIVE = "mx-4 mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border-2 border-primary bg-accent px-3.5 py-2.5 text-lg font-bold text-foreground md:mx-7";

export function SoundControl({ floating = false }: { floating?: boolean } = {}) {
  const t = useTranslations("StaffSound");
  const ctx = useStaffOrdersOptional();
  if (!ctx) return null;
  const { soundActive, activateSound, soundSettings, setSoundMuted, setSoundVolume, previewSound } = ctx;

  if (soundSettings.muted) {
    return (
      <div role="status" data-testid="sound-status" data-sound="muted" className={INACTIVE}>
        <StaffIcon name="soundOff" size={26} />
        <span className="min-w-0 flex-1">{t("muted")}</span>
        <button type="button" data-testid="sound-unmute" onClick={() => setSoundMuted(false)} className={`${BTN_PRIMARY} bg-foreground text-background focus-visible:outline-2`}>
          {t("enable")}
        </button>
      </div>
    );
  }
  if (soundActive) {
    const commit = () => previewSound();
    // F168: jačina 0 je zaseban status („tih“), ne „uključen“: zvuk se ne čuje iako je aktivan.
    const silent = soundSettings.volume === 0;
    return (
      <div
        role="status"
        data-testid="sound-status"
        data-sound={silent ? "silent" : "on"}
        className={`mx-4 mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border bg-card px-3.5 py-1.5 text-[15px] text-card-foreground md:mx-7 ${floating ? "md:self-end" : "md:self-start"} ${floating && !silent ? "xl:absolute xl:top-0 xl:right-0 xl:mt-2 xl:py-0.5" : ""}`}
      >
        <StaffIcon name={silent ? "soundOff" : "soundOn"} size={22} />
        <span className="min-w-0 flex-1 font-semibold md:flex-none">{silent ? t("silent") : t("on")}</span>
        <button type="button" data-testid="sound-mute" onClick={() => setSoundMuted(true)} className={PLAIN_BUTTON}>
          {t("mute")}
        </button>
        <label className="flex basis-full items-center gap-3 md:basis-auto">
          <span>{t("volume")}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            data-testid="sound-volume"
            value={Math.round(soundSettings.volume * 100)}
            onChange={(e) => setSoundVolume(Number(e.target.value) / 100)}
            onPointerUp={commit}
            onKeyUp={(e) => VOLUME_KEYS.has(e.key) && commit()}
            className="h-11 min-w-0 flex-1 accent-primary focus-visible:outline-2 md:w-32 md:flex-none"
          />
        </label>
        {soundSettings.volume === 0 && (
          <span role="alert" data-testid="sound-volume-zero" className="basis-full font-semibold text-destructive">
            {t("volumeZero")}
          </span>
        )}
      </div>
    );
  }
  return (
    <div role="status" data-testid="sound-status" data-sound="off" className={INACTIVE}>
      <StaffIcon name="soundOff" size={26} />
      <span className="min-w-0 flex-1">{t("off")}</span>
      <button type="button" data-testid="sound-enable" onClick={activateSound} className={`${BTN_PRIMARY} bg-foreground text-background focus-visible:outline-2`}>
        {t("enable")}
      </button>
    </div>
  );
}
