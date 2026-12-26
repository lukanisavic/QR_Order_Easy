import { z } from "zod";
import { isPasswordTooLong } from "./password";

/** Ista dužina kao pri registraciji (register-schema.ts). Poruke su ključevi prevoda (Account.errors.*). */
export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "currentRequired")
      .refine((p) => !isPasswordTooLong(p), "wrongCurrent"),
    newPassword: z
      .string()
      .min(8, "passwordShort")
      .refine((p) => !isPasswordTooLong(p), "passwordLong"),
    confirmPassword: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.confirmPassword !== v.newPassword) ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "mismatch" });
    else if (v.currentPassword && v.newPassword === v.currentPassword)
      ctx.addIssue({ code: "custom", path: ["newPassword"], message: "sameAsCurrent" });
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ChangePasswordField = "currentPassword" | "newPassword" | "confirmPassword";
export type ChangePasswordErrorKey =
  | "currentRequired"
  | "passwordShort"
  | "passwordLong"
  | "mismatch"
  | "sameAsCurrent"
  | "wrongCurrent"
  | "forbidden"
  | "generic";

export type ChangePasswordResult =
  /** sessionsKept: lozinka JESTE promijenjena, ali ostale sesije nisu poništene. */
  | { ok: true; sessionsKept?: true }
  | { ok: false; error: ChangePasswordErrorKey; field?: ChangePasswordField };

const KNOWN: ChangePasswordErrorKey[] = ["currentRequired", "passwordShort", "passwordLong", "mismatch", "sameAsCurrent", "wrongCurrent"];
const FIELDS: ChangePasswordField[] = ["currentPassword", "newPassword", "confirmPassword"];

export function validateChangePassword(
  raw: unknown,
): { ok: true; data: ChangePasswordInput } | { ok: false; error: ChangePasswordErrorKey; field: ChangePasswordField } {
  const p = changePasswordSchema.safeParse(raw);
  if (p.success) return { ok: true, data: p.data };
  const issue = p.error.issues[0];
  const field = FIELDS.includes(issue.path[0] as ChangePasswordField) ? (issue.path[0] as ChangePasswordField) : "currentPassword";
  const error = KNOWN.includes(issue.message as ChangePasswordErrorKey) ? (issue.message as ChangePasswordErrorKey) : "generic";
  return { ok: false, error, field };
}

type AuthError = { status?: number; code?: string } | null;
export type PasswordAuth = {
  /** Prijavljeni korisnik iz sesije (server), ili null. */
  getUser: () => Promise<{ id: string; email?: string | null } | null>;
  /** Ponovna autentikacija trenutnom lozinkom. */
  verify: (email: string, password: string) => Promise<{ error: AuthError }>;
  update: (password: string) => Promise<{ error: AuthError }>;
  /** Poništava sve ostale sesije (signOut scope "others"); trenutna ostaje. */
  revokeOthers: () => Promise<{ error: AuthError }>;
  /** Prijava kvara poništavanja sesija (bez ličnih podataka). */
  onRevokeFailed?: (cause: unknown) => void;
  /** F226: provjera ili upis lozinke završili su opštom greškom. */
  onFailure?: (cause: unknown) => void;
};

/** Provjerava sesiju na serveru, potvrđuje trenutnu lozinku ponovnom prijavom pa postavlja novu. */
export async function changePassword(auth: PasswordAuth, raw: unknown): Promise<ChangePasswordResult> {
  const v = validateChangePassword(raw);
  if (!v.ok) return v;
  const user = await auth.getUser();
  if (!user || !user.email) return { ok: false, error: "forbidden" };
  const re = await auth.verify(user.email, v.data.currentPassword);
  if (re.error) {
    // Samo stvarno pogrešne vjerodajnice su "wrongCurrent"; 429, 5xx i mrežne greške (status 0/nepoznat) su "generic".
    const wrong = re.error.code === "invalid_credentials" || re.error.status === 400 || re.error.status === 401;
    if (!wrong) {
      auth.onFailure?.(re.error);
      return { ok: false, error: "generic" };
    }
    return { ok: false, error: "wrongCurrent", field: "currentPassword" };
  }
  const upd = await auth.update(v.data.newPassword);
  if (upd.error) {
    if (upd.error.code === "same_password") return { ok: false, error: "sameAsCurrent", field: "newPassword" };
    if (upd.error.code === "weak_password") return { ok: false, error: "passwordShort", field: "newPassword" };
    auth.onFailure?.(upd.error);
    return { ok: false, error: "generic" };
  }
  // Lozinka je već promijenjena: neuspjelo poništavanje ostalih sesija (i bačena greška) se javlja posebno,
  // nikad kao neuspjela promjena.
  let failure: unknown;
  try {
    failure = (await auth.revokeOthers()).error;
  } catch (e) {
    failure = e;
  }
  if (!failure) return { ok: true };
  auth.onRevokeFailed?.(failure);
  return { ok: true, sessionsKept: true };
}
