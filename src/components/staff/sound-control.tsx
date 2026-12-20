"use client";
/** F054: dugme za zvuk (AS-128). Jasno pokazuje kad zvuk nije aktivan; klik pušta probni zvuk. */
import { Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useStaffOrdersOptional } from "@/components/staff/staff-orders-provider";

export function SoundControl() {
  const t = useTranslations("StaffSound");
  const ctx = useStaffOrdersOptional();
  if (!ctx) return null;
  const { soundActive, activateSound } = ctx;
  if (soundActive) {
    return (
      <p role="status" data-testid="sound-status" data-sound="on" className="flex items-center gap-2 border-b px-3 py-2 text-sm text-muted-foreground">
        <Volume2 aria-hidden className="size-4" />
        {t("on")}
      </p>
    );
  }
  return (
    <div role="status" data-testid="sound-status" data-sound="off" className="flex flex-wrap items-center gap-2 border-b bg-muted px-3 py-2 text-sm">
      <VolumeX aria-hidden className="size-4 text-destructive" />
      <span>{t("off")}</span>
      <button
        type="button"
        data-testid="sound-enable"
        onClick={activateSound}
        className="min-h-11 rounded-md border bg-background px-4 text-sm font-medium focus-visible:outline-2"
      >
        {t("enable")}
      </button>
    </div>
  );
}
