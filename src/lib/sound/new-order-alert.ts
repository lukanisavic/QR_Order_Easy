// F054: čista pravila kad se pušta zvuk nove porudžbine (AS-125). Bez browsera, lako se testira.
import type { StaffOrder } from "@/lib/staff/orders";

export type AlertTracker = {
  /**
   * Prima trenutnu listu poslije svakog uspješnog učitavanja/događaja.
   * Prvi poziv samo pamti zatečene porudžbine (bez zvuka). Poslije toga vraća true ako se pojavila bar jedna
   * nova porudžbina u statusu pending koja ranije nije viđena (više njih odjednom = jedan signal).
   */
  observe: (orders: readonly Pick<StaffOrder, "id" | "status">[]) => boolean;
};

export function createAlertTracker(): AlertTracker {
  const seen = new Set<string>();
  let primed = false;
  return {
    observe(orders) {
      let fresh = false;
      for (const o of orders) {
        if (seen.has(o.id)) continue;
        seen.add(o.id);
        if (primed && o.status === "pending") fresh = true;
      }
      primed = true;
      return fresh;
    },
  };
}
