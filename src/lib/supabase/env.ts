export type SupabaseEnvName =
  | "NEXT_PUBLIC_SUPABASE_URL"
  | "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
  | "SUPABASE_SECRET_KEY";

/** Vraća vrijednost varijable ili baca grešku sa imenom (bez vrijednosti). */
export function requireEnv(name: SupabaseEnvName, value: string | undefined): string {
  if (!value || value.trim() === "") {
    throw new Error(`Nedostaje env varijabla: ${name}`);
  }
  return value;
}

// NEXT_PUBLIC_* se mora čitati statički da bi ga Next ugradio u browser bundle.
export function getPublicSupabaseEnv() {
  return {
    url: requireEnv("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    publishableKey: requireEnv(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
  };
}

export function getSecretKey(): string {
  return requireEnv("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY);
}
