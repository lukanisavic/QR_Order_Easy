"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { decideVenue, type VenueDecisionResult } from "@/lib/admin/venue-decision";
import { changeVenuePlan, type VenuePlanResult } from "@/lib/admin/venue-plan";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";

/** Server action: uloga se provjerava na serveru, a RLS (samo superadmin) je druga linija odbrane. */
export async function decideVenueAction(venueId: string, decision: "approve" | "reject"): Promise<VenueDecisionResult> {
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const result = await decideVenue(
      {
        isSuperadmin: async () => access.kind === "superadmin",
        updatePending: async (id, patch) => {
          const r = await supabase.from("venues").update(patch).eq("id", id).eq("status", "pending").select("id");
          return { data: r.data, error: r.error };
        },
        now: () => new Date(),
      },
      { venueId, decision },
    );
    if (result.ok) {
      revalidatePath("/admin");
      revalidatePath("/admin/lokali");
    } else if (result.error === "generic") {
      Sentry.captureMessage("venue decision failed");
    }
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

/** Isključivanje / uključivanje / "Aktivan (plaćen)": mijenja samo status i paid_until. */
export async function changeVenuePlanAction(input: unknown): Promise<VenuePlanResult> {
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const result = await changeVenuePlan(
      {
        isSuperadmin: async () => access.kind === "superadmin",
        getVenue: async (id) => {
          const r = await supabase.from("venues").select("status, paid_until").eq("id", id).maybeSingle();
          return { data: r.data, error: r.error };
        },
        update: async (id, patch, from) => {
          const r = await supabase.from("venues").update(patch).eq("id", id).in("status", from).select("id");
          return { data: r.data, error: r.error };
        },
      },
      input,
    );
    if (result.ok) {
      revalidatePath("/admin");
      revalidatePath("/admin/lokali");
    } else if (result.error === "generic") {
      Sentry.captureMessage("venue plan change failed");
    }
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}
