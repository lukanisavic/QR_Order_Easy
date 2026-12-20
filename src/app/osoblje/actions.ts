"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { acceptOrder, advanceOrder, rejectOrder, type OrderActionDeps, type OrderActionResult } from "@/lib/staff/order-actions";
import { fetchOrderById } from "@/lib/staff/orders-query";
import { resolveRequest, type RequestActionDeps, type RequestActionResult } from "@/lib/staff/request-actions";
import { fetchRequestById } from "@/lib/staff/requests-query";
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

/** F058: označava poziv konobara / zahtjev za plaćanje kao riješen (ime i vrijeme upisuje baza). */
export async function resolveRequestAction(requestId: string): Promise<RequestActionResult> {
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const deps: RequestActionDeps = {
      actor: async () =>
        access.kind === "allowed" && (access.role === "staff" || access.role === "owner") ? { venueId: access.venueId } : null,
      resolve: async (venueId, id) => {
        const r = await supabase
          .from("service_requests")
          .update({ resolved_at: new Date().toISOString() })
          .eq("id", id)
          .eq("venue_id", venueId)
          .is("resolved_at", null)
          .select("id");
        return { count: r.data?.length ?? 0, error: r.error };
      },
      fetchRequest: (venueId, id) => fetchRequestById(supabase, venueId, id),
    };
    const result = await resolveRequest(deps, { requestId });
    if (result.ok) revalidatePath("/osoblje");
    else if (result.error === "generic") Sentry.captureMessage("service request resolve failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}
