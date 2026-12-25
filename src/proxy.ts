import { NextResponse, type NextRequest } from "next/server";
import { GUEST_ROUTE_HEADER, isGuestPath } from "@/i18n/config";
import { guestRewritePath } from "@/lib/guest/address";
import { isProbeAuthorized } from "@/lib/sentry-probe";
import { normalizePathname } from "@/lib/supabase/route-guard";
import { updateSession } from "@/lib/supabase/session";

const DEV_ONLY_PAGES = ["/dev/sentry-test", "/dev/tema"];

function isHiddenDevPage(request: NextRequest): boolean {
  const pathname = normalizePathname(request.nextUrl.pathname);
  if (pathname === "/dev/sentry-probe") return !isProbeAuthorized(request.headers.get("x-probe-token"));
  return process.env.NODE_ENV === "production" && DEV_ONLY_PAGES.includes(pathname);
}

export async function proxy(request: NextRequest) {
  // Razvojne stranice u produkciji, i probna stranica bez tokena, moraju biti pravi 404. notFound() u stranici stiže tek
  // u stream-u (status je već 200), zato se odlučuje ovdje. Token ide samo u zaglavlju, nikad u adresi (logovi,
  // istorija, Sentry request.url).
  if (isHiddenDevPage(request)) {
    return NextResponse.rewrite(new URL("/_nema-stranice", request.url), { status: 404 });
  }
  // F155: i18n/request.ts po ovom zaglavlju zna da je gostov meni (uvijek srpski); klijentska vrijednost se ne prihvata.
  request.headers.delete(GUEST_ROUTE_HEADER);
  if (isGuestPath(request.nextUrl.pathname)) request.headers.set(GUEST_ROUTE_HEADER, "1");
  // F215 (AS-205): /<naziv-lokala>/<kod> je ista stranica kao /m/<kod>; interno prepisivanje, adresa u browseru ostaje.
  const rewritePath = guestRewritePath(request.nextUrl.pathname);
  if (!rewritePath) return updateSession(request);
  const target = request.nextUrl.clone();
  target.pathname = rewritePath;
  return updateSession(request, target);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|(?!(?:admin|panel|osoblje|nalog)(?:/|$)).*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
