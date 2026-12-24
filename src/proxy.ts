import type { NextRequest } from "next/server";
import { GUEST_ROUTE_HEADER, isGuestPath } from "@/i18n/config";
import { updateSession } from "@/lib/supabase/session";

export async function proxy(request: NextRequest) {
  // F155: i18n/request.ts po ovom zaglavlju zna da je gostov meni (uvijek srpski); klijentska vrijednost se ne prihvata.
  request.headers.delete(GUEST_ROUTE_HEADER);
  if (isGuestPath(request.nextUrl.pathname)) request.headers.set(GUEST_ROUTE_HEADER, "1");
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|(?!(?:admin|panel|osoblje)(?:/|$)).*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
