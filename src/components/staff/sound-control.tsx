"use client";
/**
 * F054/F055: kontrola zvuka (AS-126, AS-127, AS-128). Tri jasna stanja:
 * zvuk radi (isključi + jačina), zaposleni ga je isključio (pamti se), browser ga blokira (dugme „Uključi zvuk“).
 */
import { Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useStaffOrdersOptional } from "@/components/staff/staff-orders-provider";

/** F167: probni zvuk samo poslije tipki koje stvarno mijenjaju jačinu (ne poslije Tab-a ili Shift-a). */
export const VOLUME_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);

const btn = "min-h-11 rounded-md border bg-background px-4 text-sm font-medium focus-visible:outline-2";

export function SoundControl() {
  const t = useTranslations("StaffSound");
  const ctx = useStaffOrdersOptional();
  if (!ctx) return null;
  const { soundActive, activateSound, soundSettings, setSoundMuted, setSoundVolume, previewSound } = ctx;

  if (soundSettings.muted) {
    return (
      <div role="status" data-testid="sound-status" data-sound="muted" className="flex flex-wrap items-center gap-2 border-b bg-muted px-3 py-2 text-sm">
        <VolumeX aria-hidden className="size-4 text-destructive" />
        <span>{t("muted")}</span>
        <button type="button" data-testid="sound-unmute" onClick={() => setSoundMuted(false)} className={btn}>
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
      <div role="status" data-testid="sound-status" data-sound={silent ? "silent" : "on"} className="flex flex-wrap items-center gap-3 border-b px-3 py-2 text-sm text-muted-foreground">
        <Volume2 aria-hidden className="size-4" />
        <span>{silent ? t("silent") : t("on")}</span>
        <button type="button" data-testid="sound-mute" onClick={() => setSoundMuted(true)} className={btn}>
          {t("mute")}
        </button>
        <label className="flex items-center gap-2">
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
            className="h-11 w-32 focus-visible:outline-2"
          />
        </label>
        {soundSettings.volume === 0 && (
          <span role="alert" data-testid="sound-volume-zero" className="font-medium text-destructive">
            {t("volumeZero")}
          </span>
        )}
      </div>
    );
  }
  return (
    <div role="status" data-testid="sound-status" data-sound="off" className="flex flex-wrap items-center gap-2 border-b bg-muted px-3 py-2 text-sm">
      <VolumeX aria-hidden className="size-4 text-destructive" />
      <span>{t("off")}</span>
      <button type="button" data-testid="sound-enable" onClick={activateSound} className={btn}>
        {t("enable")}
      </button>
    </div>
  );
}
