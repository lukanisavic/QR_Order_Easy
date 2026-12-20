import type { Area } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/venue-access.server";
import { OrderBoard } from "./order-board";

/** Server komponenta: provjera uloge i lokala; podaci i pretplata dolaze iz StaffOrdersProvider u layoutu osoblja. */
export async function ActiveOrders({ area = "osoblje" }: { area?: Area } = {}) {
  const access = await requireRole(area);
  if (access.kind !== "allowed") return null;
  return <OrderBoard showWho={area === "panel"} />;
}
