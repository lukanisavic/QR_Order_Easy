"use client";
/** F053: „Prije X minuta“ (AS-124). Jedan zajednički brojač za cijelu listu (useNow). */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { timeAgo } from "@/lib/staff/time-ago";

export const TIME_AGO_INTERVAL_MS = 15_000;

/**
 * Trenutno vrijeme; osvježava se svakih 15 s i odmah pri povratku taba iz pozadine.
 * Do prvog crtanja u browseru je null (server i browser ne smiju računati različito vrijeme: hydration upozorenje).
 */
export function useNow(intervalMs: number = TIME_AGO_INTERVAL_MS): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, intervalMs);
    const onVisible = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs]);
  return now;
}

export function TimeAgo({ createdAt, now, className = "text-xs text-muted-foreground" }: { createdAt: string; now: number | null; className?: string }) {
  const t = useTranslations("StaffOrders.timeAgo");
  const ago = now === null ? null : timeAgo(createdAt, now);
  const text = !ago ? "" : ago.unit === "now" ? t("now") : t(ago.unit, { count: ago.count });
  return (
    <time dateTime={createdAt} className={className} data-testid="order-time-ago">
      {text}
    </time>
  );
}
