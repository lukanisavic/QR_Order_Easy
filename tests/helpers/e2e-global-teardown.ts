// F193: poslije e2e suite-a obriši redove private.auth_attempts koje su testovi napravili (ključevi test-* / test.*).
// Pravi nalozi (demo.*, superadmin) se ne diraju. Bez ključa za bazu (lokalno) tiho preskače.
import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";

export default async function globalTeardown() {
  loadEnvConfig(process.cwd());
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return;
  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.rpc("auth_throttle_purge_test");
  if (error) console.error(`[e2e teardown] čišćenje redova ograničenja nije uspjelo: ${error.message}`);
}
