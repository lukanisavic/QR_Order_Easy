/** Šta raditi sa smoke provjerom kojoj trebaju tajne: pokreni, obori (strogi mod) ili preskoči. Nikad "prošlo" bez pokretanja. */
export function smokeRequirement(env: Record<string, string | undefined>, names: string[]) {
  const missing = names.filter((n) => !env[n]?.trim());
  const strict = Boolean(env.CI) || env.SMOKE === "1";
  const mode: "run" | "fail" | "skip" = missing.length === 0 ? "run" : strict ? "fail" : "skip";
  return { mode, missing };
}
