"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { acceptOrder, advanceOrder, rejectOrder, type OrderActionDeps, type OrderActionResult } from "@/lib/staff/order-actions";
import { fetchOrderById } from "@/lib/staff/orders-query";
import { createClient } from "@/lib/supabase/server";

async function withDeps(fn: (deps: OrderActionDeps) => Promise<OrderActionResult>): Promise<OrderActionResult> {
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const deps: OrderActionDeps = {
      actor: async () =>
        access.kind === "allowed" && (access.role === "staff" || access.role === "owner") ? { venueId: access.venueId } : null,
      setStatus: async (orderId, status, reason) => {
        const r = await supabase.rpc("set_order_status", { p_order_id: orderId, p_new_status: status, ...(reason !== null ? { p_reason: reason } : {}) });
        return { data: r.data, error: r.error };
      },
      fetchOrder: (venueId, orderId) => fetchOrderById(supabase, venueId, orderId),
    };
    const result = await fn(deps);
    if (result.ok) revalidatePath("/osoblje");
    else if (result.error === "generic") Sentry.captureMessage("order status change failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

export async function acceptOrderAction(orderId: string): Promise<OrderActionResult> {
  return withDeps((d) => acceptOrder(d, orderId));
}

export async function rejectOrderAction(orderId: string, reason: string): Promise<OrderActionResult> {
  return withDeps((d) => rejectOrder(d, { orderId, reason }));
}

export async function advanceOrderAction(orderId: string, to: string): Promise<OrderActionResult> {
  return withDeps((d) => advanceOrder(d, { orderId, to }));
}
