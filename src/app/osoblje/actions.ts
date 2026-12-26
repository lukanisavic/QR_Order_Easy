"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { acceptOrder, advanceOrder, rejectOrder, type OrderActionDeps, type OrderActionResult } from "@/lib/staff/order-actions";
import { fetchOrderById } from "@/lib/staff/orders-query";
import { resolveRequest, type RequestActionDeps, type RequestActionResult } from "@/lib/staff/request-actions";
import { setAvailability, type AvailabilityDeps, type AvailabilityResult } from "@/lib/staff/products";
import { fetchRequestById } from "@/lib/staff/requests-query";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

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
      reportError: (e) => reportFailure("order reload after status change failed", e),
    };
    const result = await fn(deps);
    if (result.ok) {
      revalidatePath("/osoblje");
      revalidatePath("/panel/porudzbine");
    }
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
      reportError: (e) => reportFailure("service request reload failed", e),
    };
    const result = await resolveRequest(deps, { requestId });
    if (result.ok) {
      revalidatePath("/osoblje");
      revalidatePath("/panel/porudzbine");
    }
    else if (result.error === "generic") Sentry.captureMessage("service request resolve failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

/** F061: zaposleni označava proizvod „trenutno nema“ / „ima“ (izričita vrijednost). Mijenja se samo is_unavailable. */
export async function setProductUnavailableAction(productId: string, unavailable: boolean): Promise<AvailabilityResult> {
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const deps: AvailabilityDeps = {
      actor: async () =>
        access.kind === "allowed" && (access.role === "staff" || access.role === "owner") ? { venueId: access.venueId } : null,
      update: async (venueId, id, value) => {
        const r = await supabase.from("products").update({ is_unavailable: value }).eq("id", id).eq("venue_id", venueId).select("id");
        return { count: r.data?.length ?? 0, error: r.error };
      },
    };
    const result = await setAvailability(deps, { productId, unavailable });
    if (result.ok) {
      revalidatePath("/osoblje/proizvodi");
      revalidatePath("/panel/porudzbine/proizvodi");
      revalidatePath("/m/[token]", "page");
    } else if (result.error === "generic") Sentry.captureMessage("product availability change failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}
