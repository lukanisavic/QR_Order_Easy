"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { IMAGE_BUCKET } from "@/lib/menu/category-image";
import { isStorageOutage, reportFailure } from "@/lib/report-failure";
import { confirmVenueLogo, removeVenueLogo, updateVenueSettings, type LogoDeps, type LogoResult, type VenueSettingsResult } from "@/lib/venue/settings";
import { storedImagePath } from "@/lib/storage/stored-image";
import { createClient } from "@/lib/supabase/server";

async function ownerVenue(supabase: Awaited<ReturnType<typeof createClient>>) {
  const access = await getVenueAccess(supabase);
  return access.kind === "allowed" && access.role === "owner" ? { venueId: access.venueId } : null;
}

/** Naziv i boja: samo vlasnik, uvijek njegov lokal (venue_id iz sesije, ne iz zahtjeva). */
export async function updateVenueSettingsAction(input: unknown): Promise<VenueSettingsResult> {
  try {
    const supabase = await createClient();
    const result = await updateVenueSettings(
      {
        actor: () => ownerVenue(supabase),
        update: async (venueId, row) => {
          const r = await supabase.from("venues").update(row).eq("id", venueId).select("id");
          return { data: r.data, error: r.error };
        },
      },
      input,
    );
    if (result.ok) {
      revalidatePath("/panel/podesavanja");
      revalidatePath("/m", "layout");
    } else if (result.error === "generic") Sentry.captureMessage("venue settings update failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

async function logoDeps(): Promise<LogoDeps> {
  const supabase = await createClient();
  const bucket = supabase.storage.from(IMAGE_BUCKET);
  return {
    actor: () => ownerVenue(supabase),
    download: async (path) => {
      const r = await bucket.download(path);
      if (isStorageOutage(r.error)) throw r.error; // F226: kvar Storage-a nije „slika nije poslata“
      return r.error || !r.data ? null : new Uint8Array(await r.data.arrayBuffer());
    },
    publicUrl: (path) => bucket.getPublicUrl(path).data.publicUrl,
    currentUrl: async (venueId) => {
      const r = await supabase.from("venues").select("logo_url").eq("id", venueId).maybeSingle();
      if (r.error) throw r.error;
      return r.data?.logo_url ?? null;
    },
    setLogoUrl: async (venueId, url) => {
      const r = await supabase.from("venues").update({ logo_url: url }).eq("id", venueId).select("id");
      return { data: r.data, error: r.error };
    },
    removeObject: async (path) => {
      const r = await bucket.remove([path]);
      if (r?.error) reportFailure("venue logo cleanup failed", r.error);
    },
    pathFromUrl: storedImagePath,
    reportError: (e) => reportFailure("venue logo cleanup failed", e),
    listLogoObjects: async (venueId) => {
      const r = await bucket.list(`${venueId}/logo`, { limit: 100 });
      if (r.error) throw r.error;
      if (!r.data) return [];
      return r.data.filter((o) => o.name).map((o) => ({ path: `${venueId}/logo/${o.name}`, createdAt: o.created_at ?? null }));
    },
  };
}

async function logoRun(fn: (d: LogoDeps) => Promise<LogoResult>): Promise<LogoResult> {
  try {
    const result = await fn(await logoDeps());
    if (result.ok) {
      try {
        revalidatePath("/panel/podesavanja");
        revalidatePath("/m", "layout");
      } catch (e) {
        Sentry.captureException(e); // logo je već sačuvan; keš greška ne smije prijaviti neuspjeh
      }
    } else if (result.error === "generic") Sentry.captureMessage("venue logo change failed");
    return result;
  } catch (e) {
    reportFailure("venue logo change threw", e);
    return { ok: false, error: "generic" };
  }
}

/** Prima samo putanju već otpremljene slike (tijelo zahtjeva je mali JSON). */
export async function confirmVenueLogoAction(input: { path: string }): Promise<LogoResult> {
  return logoRun((d) => confirmVenueLogo(d, input?.path));
}

export async function removeVenueLogoAction(): Promise<LogoResult> {
  return logoRun((d) => removeVenueLogo(d));
}
