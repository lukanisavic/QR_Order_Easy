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

/** Putanja za preusmjeravanje neprijavljenog korisnika, sa povratnom adresom. */
export function loginRedirectPath(pathname: string, search = ""): string {
  return `${LOGIN_PATH}?next=${encodeURIComponent(normalizePathname(pathname) + search)}`;
}

/** Vraća putanju za preusmjeravanje ili null ako zahtjev smije proći. */
export function decideRedirect(pathname: string, search: string, isAuthenticated: boolean): string | null {
  if (isAuthenticated || !isProtectedPath(pathname)) return null;
  return loginRedirectPath(pathname, search);
}
