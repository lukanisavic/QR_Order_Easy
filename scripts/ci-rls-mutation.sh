#!/usr/bin/env bash
# F121 (AS-058): dokaz mutacijom na PRIVREMENOM lokalnom Supabase steku u CI-ju (nikad na živoj bazi).
# Za svaku politiku oslabi WITH CHECK na (true), očekuje da odgovarajući test PADNE, vrati politiku
# pa očekuje da isti test PROĐE. Zahtijeva: lokalni stek, env iz ci-supabase-env.sh, psql.
set -uo pipefail
DB_URL=$(grep -E '^DB_URL=' "$RUNNER_TEMP/supabase.env" | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//')
[ -n "$DB_URL" ] || { echo "Nedostaje DB_URL"; exit 1; }
case "$DB_URL" in *127.0.0.1*|*localhost*) ;; *) echo "Odbijeno: DB_URL nije lokalni"; exit 1;; esac

restore() {
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q <<'SQL'
alter policy categories_update on public.categories with check ((select private.is_superadmin())
  or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));
alter policy tables_update on public.tables with check ((select private.is_superadmin())
  or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));
alter policy products_update on public.products with check ((select private.is_superadmin())
  or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())));
alter policy categories_select on public.categories using ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())));
alter policy tables_select on public.tables using ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())));
alter policy products_select on public.products using ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())));
alter policy profiles_select on public.profiles using ((select private.is_superadmin())
  or id = (select auth.uid())
  or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));
SQL
}
trap restore EXIT

# Vraca: 0 = test prosao, 1 = test pao, 2 = nejasno (preskocen / infra greska).
run() {
  local out rc
  out=$(NO_COLOR=1 FORCE_COLOR=0 npx vitest run --coverage.enabled=false "$1" -t "$2" 2>&1); rc=$?
  echo "rc=$rc"; echo "$out" | tail -8 | sed 's/^/    | /'
  if echo "$out" | grep -qE "Tests +.*[1-9][0-9]* failed"; then return 1; fi
  if [ $rc -eq 0 ] && echo "$out" | grep -qE "Tests +[1-9][0-9]* passed"; then return 0; fi
  return 2
}

fail=0
# PostgREST dodaje RETURNING, pa SELECT politika odbija novi red i bez WITH CHECK (odbrana u dubini).
# Zato prvo razvodnimo SELECT politiku (korak 1: test MORA proci, tj. sam WITH CHECK ga zaustavlja),
# pa onda oslabimo i WITH CHECK (korak 2: test MORA pasti).
check() { # politika tabela fajl test
  local s1 s2 o
  echo "== mutacija: $1 (tabela $2)"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -c "alter policy $2_select on public.$2 using (true)" || exit 1
  run "$3" "$4"; s1=$?
  if [ $s1 -eq 0 ]; then echo "OK: uz SELECT using(true) test i dalje prolazi (WITH CHECK sam brani)"; else echo "FAIL: korak 1 (kod $s1) za $4"; fail=1; fi
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -c "alter policy $1 on public.$2 with check (true)" || exit 1
  run "$3" "$4"; s2=$?
  if [ $s2 -eq 1 ]; then echo "OK: test pada uz oslabljen $1 -> $4"; else echo "FAIL: test $4 nije pao uz oslabljen $1 (kod $s2)"; fail=1; fi
  restore || exit 1
  run "$3" "$4"; o=$?
  if [ $o -eq 0 ]; then echo "OK: test prolazi uz originalne politike"; else echo "FAIL: test $4 ne prolazi uz originalne politike (kod $o)"; fail=1; fi
}

G=tests/unit/AS-058-rls-isolation-gaps.test.ts
check categories_update categories "$G" test_AS_058_owner_A_cannot_move_own_empty_category_into_venue_B
check tables_update tables "$G" test_AS_058_owner_A_cannot_move_own_empty_table_into_venue_B
check products_update products "$G" test_AS_058_owner_A_cannot_move_own_product_into_venue_B_with_B_category
check products_update products tests/unit/AS-081-rls-policies.test.ts test_AS_058_owner_A_cannot_modify_or_delete_products_or_categories_of_B

# F122 (AS-039): mutacija USING izraza politika (venue_is_live uklonjen) -> test neaktivnog lokala MORA pasti.
S=tests/unit/AS-029-rls-venue-status.test.ts
T=test_AS_039_owner_and_staff_of_disabled_venue_get_nothing_through_rest_and_regain_access_when_active
usingmut() { # politika tabela using_izraz
  local s2 o
  echo "== mutacija (USING): $1 (tabela $2)"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -c "alter policy $1 on public.$2 using ($3)" || exit 1
  run "$S" "$T"; s2=$?
  if [ $s2 -eq 1 ]; then echo "OK: test pada uz oslabljen $1"; else echo "FAIL: test nije pao uz oslabljen $1 (kod $s2)"; fail=1; fi
  restore || exit 1
  run "$S" "$T"; o=$?
  if [ $o -eq 0 ]; then echo "OK: test prolazi uz originalne politike"; else echo "FAIL: ne prolazi uz original (kod $o)"; fail=1; fi
}
usingmut profiles_select profiles "(select private.is_superadmin()) or id = (select auth.uid()) or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner')"
exit $fail
