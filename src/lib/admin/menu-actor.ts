const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Čista funkcija: samo superadmin i samo ispravan id lokala daju akteru pravo da mijenja meni tog lokala. */
export function resolveMenuActor(isSuperadmin: boolean, venueId: unknown): { venueId: string } | null {
  if (!isSuperadmin || typeof venueId !== "string" || !UUID.test(venueId)) return null;
  return { venueId };
}

export const adminMenuPath = (venueId: string) => `/admin/lokali/${venueId}/meni`;
