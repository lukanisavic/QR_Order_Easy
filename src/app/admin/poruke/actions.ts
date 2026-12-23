"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { changeContactMessage, type ContactMessageResult } from "@/lib/admin/contact-messages";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";

/** Server action: uloga se provjerava na serveru, a RLS (samo superadmin) je druga linija odbrane. */
export async function changeContactMessageAction(input: unknown): Promise<ContactMessageResult> {
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const result = await changeContactMessage(
      {
        isSuperadmin: async () => access.kind === "superadmin",
        setRead: async (id, readAt) => {
          const r = await supabase.from("contact_messages").update({ read_at: readAt }).eq("id", id).select("id");
          return { data: r.data, error: r.error };
        },
        remove: async (id) => {
          const r = await supabase.from("contact_messages").delete().eq("id", id).select("id");
          return { data: r.data, error: r.error };
        },
        now: () => new Date(),
      },
      input,
    );
    if (result.ok) revalidatePath("/admin/poruke");
    else if (result.error === "generic") Sentry.captureMessage("contact message change failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}
