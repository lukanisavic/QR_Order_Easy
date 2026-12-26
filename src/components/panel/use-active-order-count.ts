"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ACTIVE_STATUSES } from "@/lib/staff/orders";

/** Ekran porudžbina (sa pretplatom uživo) javlja tačan broj bočnoj traci ovim događajem. */
export const ACTIVE_COUNT_EVENT = "panel-active-orders";
export const ACTIVE_COUNT_POLL_MS = 30_000;

/**
 * F219: broj aktivnih porudžbina uz „Porudžbine“. Početni broj dolazi sa servera; zatim se osvježava pri promjeni
 * stranice i svakih 30 s (bez nove pretplate), a na ekranu porudžbina odmah, preko događaja. Greška zadržava stari broj.
 */
export function useActiveOrderCount(venueId: string | undefined, initial: number, pathname: string): number {
  const [count, setCount] = useState(initial);

  useEffect(() => {
    if (!venueId) return;
    let live = true;
    const load = async () => {
      try {
        const r = await createClient().from("orders").select("id", { count: "exact", head: true }).eq("venue_id", venueId).in("status", [...ACTIVE_STATUSES]);
        if (live && !r.error && typeof r.count === "number") setCount(r.count);
      } catch {
        // bez veze ostaje posljednji poznati broj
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
