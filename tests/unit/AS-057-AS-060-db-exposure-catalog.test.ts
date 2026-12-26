// @vitest-environment node
// F225: spisak SVEGA što anon i prijavljeni korisnik mogu pozvati u bazi. Nova funkcija, pogled ili tabela bez RLS-a
// ruši test dok je neko svjesno ne doda na spisak (i provjeri da ne otkriva tuđe porudžbine). Samo lokalni stek.
import nextEnv from "@next/env";
import { describe, expect, it } from "vitest";
import { localDbUrl } from "../helpers/local-stack";
import { psql } from "../helpers/local-psql";

nextEnv.loadEnvConfig(process.cwd());
const dbUrl = localDbUrl(process.env);

// Šeme Supabase platforme (nisu naše). Svaka druga šema, i nova, ulazi u provjeru.
const APP_SCHEMAS = `n.nspname !~ '^(pg_|_)' and n.nspname not in ('information_schema','auth','storage','realtime','extensions','graphql','graphql_public','vault','net','cron','pgbouncer','supabase_functions','supabase_migrations')`;
const ROLES = `(values ('anon'),('authenticated')) as r(role)`;

// Funkcije (bez okidača i funkcija ekstenzija); " definer" = security definer (zaobilazi RLS).
const FUNCTIONS = `select r.role||' '||n.nspname||'.'||p.proname||'('||pg_catalog.oidvectortypes(p.proargtypes)||')'||case when p.prosecdef then ' definer' else '' end
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join ${ROLES}
 where ${APP_SCHEMAS} and p.prorettype <> 'pg_catalog.trigger'::regtype
 and has_schema_privilege(r.role, n.oid, 'usage') and has_function_privilege(r.role, p.oid, 'execute')
 and not exists (select 1 from pg_depend d where d.classid='pg_proc'::regclass and d.objid=p.oid and d.deptype='e')`;

const relations = (where: string) => `select r.role||' '||n.nspname||'.'||c.relname
 from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join ${ROLES}
 where ${APP_SCHEMAS} and ${where} and has_schema_privilege(r.role, n.oid, 'usage')
 and (has_table_privilege(r.role, c.oid, 'select,insert,update,delete') or has_any_column_privilege(r.role, c.oid, 'select,insert,update'))`;

const GUEST = [
  "public.create_service_request(text, text, text) definer",
  "public.get_device_orders(text, text) definer",
  "public.get_guest_menu(text) definer",
  "public.submit_order(text, text, jsonb, text, text, jsonb) definer",
];
const ALLOWED = [
  ...GUEST.map((f) => `anon ${f}`),
  ...[
    ...GUEST,
    "private.app_role() definer",
    "private.app_venue_id() definer",
    "private.has_visible_char(text)",
    "private.is_superadmin() definer",
    "private.new_table_token()",
    "private.session_alive() definer",
    "private.trim_note(text)",
    "private.venue_is_live() definer",
    "public.admin_platform_stats()",
    "public.reorder_categories(uuid, uuid[])",
    "public.set_order_status(uuid, order_status, text)",
    "public.stats_product_totals(uuid, date, date, text)",
    "public.stats_venue_totals(uuid, date, date, text)",
  ].map((f) => `authenticated ${f}`),
].sort();

const rows = (sql: string) => psql(dbUrl!, sql).split(/\r?\n/).filter(Boolean).sort();

describe.skipIf(!dbUrl)("katalog baze: šta mogu anon i prijavljeni (lokalni stek)", () => {
  it("test_AS_057_AS_060_only_allow_listed_functions_are_callable_by_anon_and_signed_in_users", () => {
    expect(rows(FUNCTIONS)).toEqual(ALLOWED);
  });

  it("test_AS_057_AS_060_no_view_is_reachable_by_anon_or_signed_in_users", () => {
    expect(rows(relations("c.relkind in ('v','m','f')"))).toEqual([]);
  });

  it("test_AS_060_anon_reaches_no_table_and_every_table_signed_in_users_reach_has_row_security", () => {
    expect(rows(relations("c.relkind in ('r','p')")).filter((r) => r.startsWith("anon "))).toEqual([]);
    expect(rows(relations("c.relkind in ('r','p') and not c.relrowsecurity"))).toEqual([]);
  });
});
