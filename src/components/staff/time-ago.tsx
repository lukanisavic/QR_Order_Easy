"use client";
/** F053: „Prije X minuta“ (AS-124). Jedan zajednički brojač za cijelu listu (useNow). */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { timeAgo } from "@/lib/staff/time-ago";

export const TIME_AGO_INTERVAL_MS = 30_000;

/** Trenutno vrijeme; osvježava se svakih 30 s i odmah pri povratku taba iz pozadine. */
export function useNow(intervalMs: number = TIME_AGO_INTERVAL_MS): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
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

export function TimeAgo({ createdAt, now }: { createdAt: string; now: number }) {
  const t = useTranslations("StaffOrders.timeAgo");
  const ago = timeAgo(createdAt, now);
  const text = ago.unit === "now" ? t("now") : t(ago.unit, { count: ago.count });
  return (
    <time dateTime={createdAt} className="text-xs text-muted-foreground" data-testid="order-time-ago">
      {text}
    </time>
  );
}
