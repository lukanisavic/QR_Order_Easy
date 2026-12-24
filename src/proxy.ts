import { NextResponse, type NextRequest } from "next/server";
import { GUEST_ROUTE_HEADER, isGuestPath } from "@/i18n/config";
import { isProbeAuthorized } from "@/lib/sentry-probe";
import { updateSession } from "@/lib/supabase/session";

export async function proxy(request: NextRequest) {
  // Probna stranica bez tokena mora biti pravi 404. notFound() u stranici stiže tek u stream-u (status je već 200),
  // zato se odlučuje ovdje. Token ide samo u zaglavlju, nikad u adresi (logovi, istorija, Sentry request.url).
  if (request.nextUrl.pathname === "/dev/sentry-probe" && !isProbeAuthorized(request.headers.get("x-probe-token"))) {
    return NextResponse.rewrite(new URL("/_nema-stranice", request.url), { status: 404 });
  }
  // F155: i18n/request.ts po ovom zaglavlju zna da je gostov meni (uvijek srpski); klijentska vrijednost se ne prihvata.
  request.headers.delete(GUEST_ROUTE_HEADER);
  if (isGuestPath(request.nextUrl.pathname)) request.headers.set(GUEST_ROUTE_HEADER, "1");
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|(?!(?:admin|panel|osoblje)(?:/|$)).*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
