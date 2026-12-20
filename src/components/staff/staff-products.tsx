import * as Sentry from "@sentry/nextjs";
import type { Area } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/venue-access.server";
import { fetchStaffMenu, type StaffMenu } from "@/lib/staff/products-query";
import { createClient } from "@/lib/supabase/server";
import { ProductsList } from "./products-list";

/** F061: server komponenta; provjera uloge i lokala, proizvodi samo za lokal korisnika (RLS + filter). */
export async function StaffProducts({ area = "osoblje" }: { area?: Area } = {}) {
  const access = await requireRole(area);
  if (access.kind !== "allowed") return null;
  let menu: StaffMenu | null = null;
  try {
    menu = await fetchStaffMenu(await createClient(), access.venueId);
  } catch (e) {
    Sentry.captureException(e);
  }
  return <ProductsList venueId={access.venueId} initial={menu} />;
}
