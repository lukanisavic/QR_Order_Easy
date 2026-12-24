// F124/F195: čišćenje zaostalih test podataka iz baze, ISTIM pravilom kao teardown (scripts/test-data-rules.mjs).
// Upotreba: node scripts/cleanup-stale-test-data.mjs [--min=60] [--out=putanja.md]            (samo spisak)
//           ... --delete (--tag=xyz | TEST_RUN_TAG | --venues=<id,...>) --confirm=<project-ref> [--max=50]
// Bez --delete samo ispisuje (i opciono zapisuje) tačan spisak. E-mail se ispisuje samo ako je test korisnik.
// --confirm nije potreban za lokalni stack. Logika i zaštite: scripts/cleanup-core.mjs.
import fs from "node:fs";
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { runCleanup } from "./cleanup-core.mjs";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Nedostaju NEXT_PUBLIC_SUPABASE_URL ili SUPABASE_SECRET_KEY.");
  process.exit(2);
}
const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const { code, text, out } = await runCleanup({ admin, url, argv: process.argv.slice(2), env: process.env });
if (out && text) fs.writeFileSync(out, text);
if (text) console.log(text);
process.exitCode = code;
