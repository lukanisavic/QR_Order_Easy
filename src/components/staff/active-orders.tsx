import { requireRole } from "@/lib/auth/venue-access.server";
import { OrderBoard } from "./order-board";

/** Server komponenta: provjera uloge i lokala; podaci i pretplata dolaze iz StaffOrdersProvider u layoutu osoblja. */
export async function ActiveOrders() {
  const access = await requireRole("osoblje");
  if (access.kind !== "allowed") return null;
  return <OrderBoard />;
}
