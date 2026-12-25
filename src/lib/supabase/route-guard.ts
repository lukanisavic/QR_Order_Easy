export const PROTECTED_PREFIXES = ["/admin", "/panel", "/osoblje", "/nalog"] as const;
export const LOGIN_PATH = "/prijava";

/** Dekodira procenat-kodiranje i spaja duple kose crte prije provjere zaštite. */
export function normalizePathname(pathname: string): string {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    // neispravno kodiranje: koristi sirovu putanju
  }
  const collapsed = decoded.replace(/[\\/]+/g, "/");
  return collapsed.length > 1 ? collapsed.replace(/\/+$/, "") || "/" : collapsed;
}

export function isProtectedPath(rawPathname: string): boolean {
  const pathname = normalizePathname(rawPathname);
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Oblasti u kojima se sesija mora potvrditi na auth serveru (getUser), ne samo iz potpisa tokena (getClaims). */
export const LIVE_SESSION_PREFIXES = ["/admin", "/panel", "/osoblje", "/nalog"] as const;

/**
 * F133: getClaims() provjerava samo potpis i rok tokena, pa bi opozvana sesija (admin reset lozinke) prolazila do isteka JWT-a (~1h).
 * Za ove oblasti proxy dodatno zove getUser(), koji odbija token čija sesija više ne postoji.
 */
export function requiresLiveSession(rawPathname: string): boolean {
  const pathname = normalizePathname(rawPathname);
  return LIVE_SESSION_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Putanja za preusmjeravanje neprijavljenog korisnika, sa povratnom adresom. */
export function loginRedirectPath(pathname: string, search = ""): string {
  return `${LOGIN_PATH}?next=${encodeURIComponent(normalizePathname(pathname) + search)}`;
}

/** Vraća putanju za preusmjeravanje ili null ako zahtjev smije proći. */
export function decideRedirect(pathname: string, search: string, isAuthenticated: boolean): string | null {
  if (isAuthenticated || !isProtectedPath(pathname)) return null;
  return loginRedirectPath(pathname, search);
}
