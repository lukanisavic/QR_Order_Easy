import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAuthOutage, reportFailure } from "@/lib/report-failure";
import { getPublicSupabaseEnv } from "./env";
import { decideRedirect, requiresLiveSession } from "./route-guard";

/** Osvježava sesiju u kolačićima i preusmjerava neprijavljene sa zaštićenih ruta. */
export async function updateSession(request: NextRequest, rewriteTo?: URL) {
  const pass = () => (rewriteTo ? NextResponse.rewrite(rewriteTo, { request }) : NextResponse.next({ request }));
  let response = pass();
  const pendingHeaders: Record<string, string> = {};
  const { url, publishableKey } = getPublicSupabaseEnv();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = pass();
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => {
          pendingHeaders[k] = v;
          response.headers.set(k, v);
        });
      },
    },
  });

  let authenticated = false;
  let failed = false;
  try {
    const { data, error } = await supabase.auth.getClaims();
    authenticated = Boolean(data?.claims);
    failed = Boolean(error);
    if (isAuthOutage(error)) reportFailure("proxy session: claims check failed", error);
    if (authenticated && !failed && requiresLiveSession(request.nextUrl.pathname)) {
      // Opozvana sesija: potpis tokena je i dalje valjan, ali auth server je više ne poznaje.
      const { data: live, error: liveError } = await supabase.auth.getUser();
      if (isAuthOutage(liveError)) reportFailure("proxy session: live check failed", liveError);
      if (liveError || !live?.user) failed = true;
    }
  } catch (e) {
    // bačen 4xx (npr. neispravan token) je obična odjavljenost
    if (isAuthOutage(e)) reportFailure("proxy session: check threw", e);
    failed = true;
  }
  // Greška pri provjeri sesije: zaštićene rute se tretiraju kao neprijavljene (fail closed).
  const target = decideRedirect(request.nextUrl.pathname, request.nextUrl.search, authenticated && !failed);
  if (target) {
    const redirect = NextResponse.redirect(new URL(target, request.url));
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    Object.entries(pendingHeaders).forEach(([k, v]) => redirect.headers.set(k, v));
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }
  return response;
}
