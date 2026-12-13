import { z } from "zod";

/** Imena env varijabli koje skripta traži (vrijednosti se nikad ne ispisuju). */
export const SUPERADMIN_ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
  "SUPERADMIN_USERNAME",
  "SUPERADMIN_EMAIL",
  "SUPERADMIN_PASSWORD",
] as const;

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  SUPERADMIN_USERNAME: z.string().trim().min(3).max(32).regex(/^[a-z0-9._-]+$/i),
  SUPERADMIN_EMAIL: z.string().trim().email(),
  SUPERADMIN_PASSWORD: z.string().min(8),
});

export type SuperadminConfig = z.infer<typeof envSchema>;

export type ConfigResult = { ok: true; data: SuperadminConfig } | { ok: false; missing: string[]; invalid: string[] };

/** Čista funkcija: provjerava env; vraća samo IMENA varijabli koje fale ili su neispravne, nikad vrijednosti. */
export function readSuperadminConfig(env: Record<string, string | undefined>): ConfigResult {
  const missing = SUPERADMIN_ENV_KEYS.filter((k) => !env[k] || env[k]!.trim() === "");
  if (missing.length) return { ok: false, missing, invalid: [] };
  const p = envSchema.safeParse(env);
  if (!p.success) {
    const invalid = [...new Set(p.error.issues.map((i) => String(i.path[0])))];
    return { ok: false, missing: [], invalid };
  }
  return {
    ok: true,
    data: { ...p.data, SUPERADMIN_USERNAME: p.data.SUPERADMIN_USERNAME.toLowerCase(), SUPERADMIN_EMAIL: p.data.SUPERADMIN_EMAIL.toLowerCase() },
  };
}

type Err = { message?: string; code?: string } | null;
/** Minimalni oblik admin klijenta koji koristimo (olakšava test bez baze). */
export interface SuperadminAdmin {
  createUser(a: { email: string; password: string; email_confirm: boolean }): Promise<{ data: { user: { id: string } | null }; error: Err }>;
  deleteUser(id: string): Promise<{ error: Err }>;
  findProfileByUsername(username: string): Promise<{ data: { id: string; role: string } | null; error: Err }>;
  insertProfile(p: { id: string; role: "superadmin"; username: string; display_name: string; venue_id: null }): Promise<{ error: Err }>;
}

export type CreateResult =
  | { ok: true; status: "created" | "exists"; userId: string }
  | { ok: false; error: "usernameTakenByOtherRole" | "emailTaken" | "generic" };

/** Kreira superadmina (bez lokala). Ponovno pokretanje je bezopasno: postojeći superadmin se ne dira. */
export async function createSuperadmin(admin: SuperadminAdmin, cfg: SuperadminConfig): Promise<CreateResult> {
  const existing = await admin.findProfileByUsername(cfg.SUPERADMIN_USERNAME);
  if (existing.error) return { ok: false, error: "generic" };
  if (existing.data) {
    return existing.data.role === "superadmin"
      ? { ok: true, status: "exists", userId: existing.data.id }
      : { ok: false, error: "usernameTakenByOtherRole" };
  }
  const created = await admin.createUser({ email: cfg.SUPERADMIN_EMAIL, password: cfg.SUPERADMIN_PASSWORD, email_confirm: true });
  if (created.error || !created.data.user) {
    const c = created.error?.code;
    if (c === "email_exists" || c === "user_already_exists") return { ok: false, error: "emailTaken" };
    return { ok: false, error: "generic" };
  }
  const userId = created.data.user.id;
  const prof = await admin.insertProfile({
    id: userId,
    role: "superadmin",
    username: cfg.SUPERADMIN_USERNAME,
    display_name: cfg.SUPERADMIN_USERNAME,
    venue_id: null,
  });
  if (prof.error) {
    await admin.deleteUser(userId); // bez siročadi
    return { ok: false, error: "generic" };
  }
  return { ok: true, status: "created", userId };
}
