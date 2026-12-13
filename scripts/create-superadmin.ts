// Pokretanje: npm run create-superadmin  (Node 22+ direktno izvršava .ts)
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { createSuperadmin, readSuperadminConfig } from "../src/lib/auth/create-superadmin.ts";

nextEnv.loadEnvConfig(process.cwd());

const cfg = readSuperadminConfig(process.env);
if (!cfg.ok) {
  if (cfg.missing.length) console.error(`Nedostaje env varijabla: ${cfg.missing.join(", ")}`);
  if (cfg.invalid.length) console.error(`Neispravna env varijabla: ${cfg.invalid.join(", ")}`);
  process.exit(1);
}

const sb = createClient(cfg.data.NEXT_PUBLIC_SUPABASE_URL, cfg.data.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const result = await createSuperadmin(
  {
    createUser: async (a) => {
      const r = await sb.auth.admin.createUser(a);
      return { data: { user: r.data.user ? { id: r.data.user.id } : null }, error: r.error ? { message: r.error.message, code: r.error.code } : null };
    },
    deleteUser: async (id) => {
      const r = await sb.auth.admin.deleteUser(id);
      return { error: r.error ? { message: r.error.message } : null };
    },
    findProfileByUsername: async (u) => {
      const r = await sb.from("profiles").select("id, role").eq("username", u).maybeSingle();
      return { data: r.data, error: r.error ? { message: r.error.message } : null };
    },
    insertProfile: async (p) => {
      const r = await sb.from("profiles").insert(p);
      return { error: r.error ? { message: r.error.message } : null };
    },
  },
  cfg.data,
);

if (!result.ok) {
  console.error(`Superadmin nije kreiran: ${result.error}`);
  process.exit(1);
}
console.log(result.status === "created" ? "Superadmin nalog je kreiran." : "Superadmin nalog već postoji; ništa nije mijenjano.");
