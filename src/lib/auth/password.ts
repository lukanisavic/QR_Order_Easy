/** GoTrue/bcrypt koristi najviše 72 BAJTA lozinke (ne UTF-16 jedinica), pa dužinu mjerimo u bajtovima. */
export const MAX_PASSWORD_BYTES = 72;

export function passwordBytes(s: string): number {
  return new TextEncoder().encode(s).length;
}

export function isPasswordTooLong(s: string): boolean {
  return passwordBytes(s) > MAX_PASSWORD_BYTES;
}
