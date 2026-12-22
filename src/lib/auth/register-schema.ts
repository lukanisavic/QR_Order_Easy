import { z } from "zod";
import { isPasswordTooLong } from "./password";

/** Rezervisani domen internih adresa zaposlenih (F177/AS-144): vlasnik se ne smije registrovati s njim. */
export const STAFF_EMAIL_DOMAIN = "staff.qr-order-easy.invalid";

/** Zajednička šema za formu i server. Poruke su ključevi prevoda (Register.errors.*). */
export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._]{3,30}$/, "usernameInvalid"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("emailInvalid"))
    .refine((e) => !e.endsWith(`@${STAFF_EMAIL_DOMAIN}`), "emailReserved"),
  password: z
    .string()
    .min(8, "passwordShort")
    .refine((p) => !isPasswordTooLong(p), "passwordLong"),
  venueName: z.string().trim().min(2, "venueNameInvalid").max(60, "venueNameInvalid"),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const registerFields = ["username", "email", "password", "venueName"] as const;
export type RegisterField = (typeof registerFields)[number];

export type RegisterErrorKey =
  | "usernameInvalid"
  | "emailInvalid"
  | "emailReserved"
  | "passwordShort"
  | "passwordLong"
  | "venueNameInvalid"
  | "usernameTaken"
  | "emailTaken"
  | "tooManyAttempts"
  | "generic";

export type RegisterResult =
  | { ok: true; data: { userId: string; venueId: string } }
  | { ok: false; error: RegisterErrorKey; field?: RegisterField };

/** Validira sirovi unos (FormData vrijednosti); vraća prvi problem po polju. */
export function validateRegister(
  raw: unknown,
): { ok: true; data: RegisterInput } | { ok: false; error: RegisterErrorKey; field: RegisterField } {
  const parsed = registerSchema.safeParse(raw);
  if (parsed.success) return { ok: true, data: parsed.data };
  const issue = parsed.error.issues[0];
  const field = (registerFields as readonly string[]).includes(String(issue.path[0]))
    ? (issue.path[0] as RegisterField)
    : "username";
  const known: RegisterErrorKey[] = ["usernameInvalid", "emailInvalid", "emailReserved", "passwordShort", "passwordLong", "venueNameInvalid"];
  const error = known.includes(issue.message as RegisterErrorKey) ? (issue.message as RegisterErrorKey) : fieldDefault(field);
  return { ok: false, error, field };
}

function fieldDefault(field: RegisterField): RegisterErrorKey {
  return { username: "usernameInvalid", email: "emailInvalid", password: "passwordShort", venueName: "venueNameInvalid" }[
    field
  ] as RegisterErrorKey;
}
