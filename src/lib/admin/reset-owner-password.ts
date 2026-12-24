import { z } from "zod";
import { isPasswordTooLong } from "@/lib/auth/password";

/** Dijeljena šema za formu i server. Poruke su ključevi prevoda (AdminResetPassword.errors.*). */
export const resetOwnerPasswordSchema = z
  .object({
    venueId: z.string().uuid("invalidInput"),
    newPassword: z
      .string()
      .min(8, "passwordShort")
      .refine((p) => !isPasswordTooLong(p), "passwordLong"),
    confirmPassword: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.confirmPassword !== v.newPassword) ctx.addIssue({ code: "custom", path: ["confirmPassword"], message: "mismatch" });
  });

export type ResetOwnerPasswordField = "newPassword" | "confirmPassword";
export type ResetOwnerPasswordErrorKey = "invalidInput" | "passwordShort" | "passwordLong" | "mismatch" | "forbidden" | "noOwner" | "sessionsNotRevoked" | "generic";
export type ResetOwnerPasswordResult = { ok: true } | { ok: false; error: ResetOwnerPasswordErrorKey; field?: ResetOwnerPasswordField };

const KNOWN: ResetOwnerPasswordErrorKey[] = ["invalidInput", "passwordShort", "passwordLong", "mismatch"];

export type ResetOwnerPasswordDeps = {
  isSuperadmin: () => Promise<boolean>;
  /** Id vlasnika (role owner) baš tog lokala, ili null. */
  findOwnerId: (venueId: string) => Promise<{ data: string | null; error: unknown }>;
  setPassword: (userId: string, password: string) => Promise<{ error: unknown }>;
  /** Odjavljuje vlasnika sa svih uređaja (briše sve sesije). */
  revokeSessions: (userId: string) => Promise<{ error: unknown }>;
};

/** Uloga se provjerava prije bilo kakvog čitanja ili izmjene; mijenja se samo lozinka vlasnika tog lokala. */
export async function resetOwnerPassword(deps: ResetOwnerPasswordDeps, raw: unknown): Promise<ResetOwnerPasswordResult> {
  if (!(await deps.isSuperadmin())) return { ok: false, error: "forbidden" };
  const p = resetOwnerPasswordSchema.safeParse(raw);
  if (!p.success) {
    const issue = p.error.issues[0];
    const error = KNOWN.includes(issue.message as ResetOwnerPasswordErrorKey) ? (issue.message as ResetOwnerPasswordErrorKey) : "generic";
    const f = issue.path[0];
    const field = f === "newPassword" || f === "confirmPassword" ? f : undefined;
    return field ? { ok: false, error, field } : { ok: false, error };
  }
  const owner = await deps.findOwnerId(p.data.venueId);
  if (owner.error) return { ok: false, error: "generic" };
  if (!owner.data) return { ok: false, error: "noOwner" };
  const upd = await deps.setPassword(owner.data, p.data.newPassword);
  if (upd.error) return { ok: false, error: "generic" };
  // Lozinka je već promijenjena; ako odjava ne uspije, admin to mora znati (stare sesije još važe) i može ponoviti (idempotentno).
  const rev = await deps.revokeSessions(owner.data);
  if (rev.error) return { ok: false, error: "sessionsNotRevoked" };
  return { ok: true };
}
