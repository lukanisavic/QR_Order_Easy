import { execFileSync } from "node:child_process";

/** Jedna SQL naredba preko psql-a na lokalnom steku (adresu daje localDbUrl). */
export function psql(dbUrl: string, sql: string): string {
  const env = { ...process.env };
  for (const k of ["PGHOST", "PGHOSTADDR", "PGSERVICE", "PGSERVICEFILE"]) delete env[k];
  return execFileSync("psql", [dbUrl, "-X", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { env, encoding: "utf8" }).trim();
}
