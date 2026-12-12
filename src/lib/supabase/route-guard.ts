export const PROTECTED_PREFIXES = ["/admin", "/panel", "/osoblje"] as const;
export const LOGIN_PATH = "/prijava";

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Putanja za preusmjeravanje neprijavljenog korisnika, sa povratnom adresom. */
export function loginRedirectPath(pathname: string, search = ""): string {
  return `${LOGIN_PATH}?next=${encodeURIComponent(pathname + search)}`;
}

/** Vraća putanju za preusmjeravanje ili null ako zahtjev smije proći. */
export function decideRedirect(pathname: string, search: string, isAuthenticated: boolean): string | null {
  if (isAuthenticated || !isProtectedPath(pathname)) return null;
  return loginRedirectPath(pathname, search);
}
