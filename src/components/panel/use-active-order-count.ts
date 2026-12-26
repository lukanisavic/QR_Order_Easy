"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ACTIVE_STATUSES } from "@/lib/staff/orders";
import { reportFailure } from "@/lib/report-failure-client";

/** Ekran porudžbina (sa pretplatom uživo) javlja tačan broj bočnoj traci ovim događajem. */
export const ACTIVE_COUNT_EVENT = "panel-active-orders";
export const ACTIVE_COUNT_POLL_MS = 30_000;
const FAILURES_BEFORE_REPORT = 2;

/**
 * F219: broj aktivnih porudžbina uz „Porudžbine“. Početni broj dolazi sa servera; zatim se osvježava pri promjeni
 * stranice i svakih 30 s (bez nove pretplate), a na ekranu porudžbina odmah, preko događaja. Greška zadržava stari broj.
 */
export function useActiveOrderCount(venueId: string | undefined, initial: number, pathname: string): number {
  const [count, setCount] = useState(initial);
  const failures = useRef(0);

  useEffect(() => {
    if (!venueId) return;
    let live = true;
    // F226 (AS-167): jedan promašaj je prolazan; prijavljuje se drugi zaredom, jednom po prekidu. Bez mreže se ne broji.
    const failed = (cause: unknown) => {
      if (navigator.onLine === false) return;
      if (++failures.current === FAILURES_BEFORE_REPORT) reportFailure("panel: active order count keeps failing", cause);
    };
    const load = async () => {
      try {
        const r = await createClient().from("orders").select("id", { count: "exact", head: true }).eq("venue_id", venueId).in("status", [...ACTIVE_STATUSES]);
        if (live && r.error) failed(r.error);
        else if (live && typeof r.count === "number") {
          failures.current = 0;
          setCount(r.count);
        }
      } catch (e) {
        if (live) failed(e); // ostaje posljednji poznati broj
      }
    };
    const onEvent = (e: Event) => setCount((e as CustomEvent<number>).detail);
    window.addEventListener(ACTIVE_COUNT_EVENT, onEvent);
    void load();
    const timer = setInterval(() => void load(), ACTIVE_COUNT_POLL_MS);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener(ACTIVE_COUNT_EVENT, onEvent);
    };
  }, [venueId, pathname]);

  return count;
}
