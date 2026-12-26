#!/usr/bin/env bash
# F121 (AS-058): dokaz mutacijom na PRIVREMENOM lokalnom Supabase steku u CI-ju (nikad na živoj bazi).
# Za svaku politiku oslabi WITH CHECK na (true), očekuje da odgovarajući test PADNE, vrati politiku
# pa očekuje da isti test PROĐE. Zahtijeva: lokalni stek, env iz ci-supabase-env.sh, psql.
set -uo pipefail
DB_URL=$(grep -E '^DB_URL=' "$RUNNER_TEMP/supabase.env" | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//')
[ -n "$DB_URL" ] || { echo "Nedostaje DB_URL"; exit 1; }
# Host se parsira kao URL i mora biti TACNO 127.0.0.1 ili localhost (ne podniz: npr. 127.0.0.1.evil.com).
# libpq parametri u upitu (?host= / ?hostaddr= / ?service=, i kodirani) nadjačavaju host iz URL-a, pa se odbija svaki upit.
# Više od jednog "@" libpq i URL parser čitaju različito, pa se i to odbija.
DB_HOST=$(DB_URL="$DB_URL" node -e 'try{const s=process.env.DB_URL,u=new URL(s);console.log(s.includes("?")||s.includes("#")||s.split("@").length>2?"":u.hostname)}catch{console.log("")}')
case "$DB_HOST" in 127.0.0.1|localhost) ;; *) echo "Odbijeno: DB_URL nije lokalni (host='$DB_HOST')"; exit 1;; esac
# F208: vitest pokretanja ispod koriste NEXT_PUBLIC_SUPABASE_URL (ne DB_URL). Mora biti postavljen i lokalan:
# nepostavljen bi se učitao iz .env (produkcija), pa bi testovi pisali u živu bazu.
APP_HOST=$(APP_URL="${NEXT_PUBLIC_SUPABASE_URL:-}" node -e 'try{const u=new URL(process.env.APP_URL);console.log(["http:","https:"].includes(u.protocol)?u.hostname:"")}catch{console.log("")}')
case "$APP_HOST" in 127.0.0.1|localhost) ;; *) echo "Odbijeno: NEXT_PUBLIC_SUPABASE_URL nije lokalni (host='$APP_HOST')"; exit 1;; esac
# Isto važi za okruženje: PGHOSTADDR/PGSERVICE bi preusmjerili vezu i uz lokalni URL.
unset PGHOST PGHOSTADDR PGSERVICE PGSERVICEFILE

# Tačno vraćanje: na početku (nepromijenjen stek, tek primijenjene migracije) snimimo definicije SVIH politika
# u javnoj šemi kao "alter policy" skriptu; restore je ponovo primijeni. Na kraju se hash definicija provjerava.
WORK=$(mktemp -d)
POLDEF="select schemaname||'.'||tablename||'.'||policyname||' | '||coalesce(qual,'')||' | '||coalesce(with_check,'') from pg_policies where schemaname='public' order by tablename, policyname"
psql "$DB_URL" -At -v ON_ERROR_STOP=1 -c "select format('alter policy %I on %I.%I%s%s;', policyname, schemaname, tablename,
  case when qual is not null then ' using ('||qual||')' else '' end,
  case when with_check is not null then ' with check ('||with_check||')' else '' end)
  from pg_policies where schemaname='public' order by tablename, policyname" > "$WORK/restore.sql" || exit 1
[ -s "$WORK/restore.sql" ] || { echo "Nema politika za snimanje"; exit 1; }
HASH0=$(psql "$DB_URL" -At -c "$POLDEF" | md5sum | cut -d' ' -f1)
# Privremena politika i pravo koje dodaje anon mutacija (AS-060); "alter policy" skripta ih ne bi uklonila.
ANON_UNDO="drop policy if exists mutation_orders_anon on public.orders; revoke select on public.orders from anon;"
ANON_ADDED=0
# F225: SQL fajl koji vraća izmjenu funkcije/probni objekat (prazno = nema ničega za vratiti).
EXTRA_UNDO=""
restore() {
  if [ -n "$EXTRA_UNDO" ]; then psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f "$EXTRA_UNDO" || return 1; EXTRA_UNDO=""; fi
  if [ "$ANON_ADDED" = 1 ]; then psql "$DB_URL" -v ON_ERROR_STOP=1 -q -c "$ANON_UNDO" || return 1; ANON_ADDED=0; fi
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f "$WORK/restore.sql"
}
# Glasno ciscenje: ako zavrsno vracanje politika ne uspije ili hash nije isti, skripta pada s kodom != 0
# (cak i ako su svi koraci prosli), da CI nikad ne ostavi tiho mutiran stek.
cleanup() {
  local rc=$? crc=0
  restore || { echo "FAIL: zavrsno vracanje politika nije uspjelo"; crc=1; }
  if [ $crc -eq 0 ] && [ "$(psql "$DB_URL" -At -c "$POLDEF" | md5sum | cut -d' ' -f1)" != "$HASH0" ]; then
    echo "FAIL: nakon ciscenja definicije politika se razlikuju od pocetnih"; crc=1
  fi
  rm -rf "$WORK" || { echo "FAIL: brisanje $WORK nije uspjelo"; crc=1; }
  [ $rc -ne 0 ] && exit $rc
  exit $crc
}
trap cleanup EXIT

# Vraca: 0 = test prosao, 1 = test pao ASSERTION-om, 2 = nejasno (preskocen / hook / mreza / infra greska).
run() {
  local out rc
  out=$(NO_COLOR=1 FORCE_COLOR=0 npx vitest run --coverage.enabled=false "$1" -t "$2" 2>&1); rc=$?
  echo "rc=$rc"; echo "$out" | tail -8 | sed 's/^/    | /'
  if echo "$out" | grep -qE "beforeAll|beforeEach|afterAll|ECONN|fetch failed|ENOTFOUND"; then return 2; fi
  if echo "$out" | grep -qE "Tests +.*[1-9][0-9]* failed" && echo "$out" | grep -q "AssertionError"; then return 1; fi
  if [ $rc -eq 0 ] && echo "$out" | grep -qE "Tests +[1-9][0-9]* passed"; then return 0; fi
  return 2
}

# F125: pokrece tri testa neaktivnog lokala (pending/rejected/disabled) i vraca verdikt po testu u $WORK/verdict.txt.
# Test se racuna kao "uhvacen" samo kad padne AssertionError-om koji sadrzi oznaku $1 (provjera koja je mutirana).
S=tests/unit/AS-029-rls-venue-status.test.ts
runstatus() { # oznaka
  rm -f "$WORK/r.json"
  NO_COLOR=1 FORCE_COLOR=0 npx vitest run --coverage.enabled=false --reporter=json --outputFile="$WORK/r.json" "$S" -t "owner_and_staff_of_" > "$WORK/vitest.log" 2>&1
  [ -s "$WORK/r.json" ] || { echo "    nema JSON izvjestaja"; tail -5 "$WORK/vitest.log" | sed 's/^/    | /'; : > "$WORK/verdict.txt"; return; }
  node scripts/ci-vitest-verdict.mjs "$WORK/r.json" "$1" > "$WORK/verdict.txt"
}
verdict_of() { grep "_of_$1_venue" "$WORK/verdict.txt" | head -1 | cut -d' ' -f1; }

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

# F199 (AS-057/060): izolacija ČITANJA. Test mora pasti AssertionError-om dok je mutacija na snazi, a proći poslije
# vraćanja. Verdikt se čita iz JSON izvještaja, pa ispis koda oko greške ne može zbuniti provjeru.
readverdict() { # fajl test -> KILLED | PASSED | OTHER | prazno
  rm -f "$WORK/r.json"
  NO_COLOR=1 FORCE_COLOR=0 npx vitest run --coverage.enabled=false --reporter=json --outputFile="$WORK/r.json" "$1" -t "$2" > "$WORK/vitest.log" 2>&1
  [ -s "$WORK/r.json" ] || { tail -5 "$WORK/vitest.log" | sed 's/^/    | /' >&2; return; }
  node scripts/ci-vitest-verdict.mjs "$WORK/r.json" "AssertionError" | grep -F " $2" | head -1 | cut -d' ' -f1
}
readmut() { # ime sql fajl test
  local v
  echo "== mutacija čitanja: $1 -> $4"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -c "$2" || exit 1
  v=$(readverdict "$3" "$4")
  if [ "$v" = "KILLED" ]; then echo "OK: MUTACIJA $1 -> pao $4"
  else echo "FAIL: mutacija $1 nije uhvacena u $4 (verdikt: ${v:-nema})"; fail=1; fi
  restore || exit 1
  v=$(readverdict "$3" "$4")
  if [ "$v" = "PASSED" ]; then echo "OK: $4 prolazi uz originalne politike"
  else echo "FAIL: $4 ne prolazi uz originalne politike (verdikt: ${v:-nema})"; fail=1; fi
}
# orders_select bez ograničenja na vlastiti lokal
SEL="alter policy orders_select on public.orders using ((select private.is_superadmin()) or (select private.venue_is_live()))"
readmut orders_select_venue_scope "$SEL" tests/unit/AS-057-orders-schema.test.ts test_AS_057_owner_of_venue_A_and_anon_cannot_read_orders_of_venue_B
readmut orders_select_venue_scope "$SEL" tests/unit/AS-060-rls-isolation.test.ts test_AS_057_owner_A_cannot_read_or_change_orders_of_B
readmut orders_select_venue_scope "$SEL" tests/unit/AS-060-rls-isolation.test.ts test_AS_059_staff_of_each_venue_sees_only_own_orders_and_tables
# Gost (anon) dobije čitanje porudžbina
ANON_ADDED=1
readmut orders_anon_read "grant select on public.orders to anon; create policy mutation_orders_anon on public.orders for select to anon using (true)" \
  tests/unit/AS-060-rls-isolation.test.ts test_AS_060_guest_anon_cannot_read_orders_or_items_even_by_known_id

# F125 (AS-029/039/045): za svaku mutaciju politike (venue_is_live uklonjen) SVA TRI testa (pending, rejected,
# disabled) moraju pasti bas na mutiranoj provjeri; nakon vracanja politika sva tri moraju proci.
statusmut() { # ime oznaka sql...
  local name=$1 label=$2 st v
  shift 2
  echo "== mutacija (venue_is_live uklonjen): $name  (ocekivana provjera: $label)"
  for q in "$@"; do psql "$DB_URL" -v ON_ERROR_STOP=1 -q -c "$q" || exit 1; done
  runstatus "$label"
  for st in pending rejected disabled; do
    v=$(verdict_of "$st")
    if [ "$v" = "KILLED" ]; then echo "OK: MUTACIJA $name -> pao test test_*_of_${st}_venue na provjeri '$label'"
    else echo "FAIL: mutacija $name nije uhvacena u testu za '$st' (verdikt: ${v:-nema})"; fail=1; fi
  done
  restore || exit 1
  runstatus "$label"
  for st in pending rejected disabled; do
    v=$(verdict_of "$st")
    if [ "$v" = "PASSED" ]; then echo "OK: test '$st' prolazi uz originalne politike"; else echo "FAIL: test '$st' ne prolazi uz originalne politike (verdikt: ${v:-nema})"; fail=1; fi
  done
}

OWN="(venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner')"
for t in categories tables products orders service_requests; do
  statusmut "${t}_insert" "$t.insert" \
    "alter policy ${t}_insert on public.$t with check ((select private.is_superadmin()) or $OWN)"
done
# order_items_insert: exists() cita orders pod RLS-om, a orders_select trazi venue_is_live, pa bi sama mutacija
# uklanjanja venue_is_live bila bez efekta (odbrana u dubini; mutacija orders_select bi pak pala ranije, na provjeri
# citanja). Zato se mutira cijelo pravilo: bez venue_is_live i bez exists() uslova (ostaje samo uloga vlasnika).
statusmut "order_items_insert" "order_items.insert" \
  "alter policy order_items_insert on public.order_items with check ((select private.is_superadmin()) or (select private.app_role()) = 'owner')"
statusmut "venues_update" "venues.update" \
  "alter policy venues_update on public.venues using ((select private.is_superadmin()) or (id = (select private.app_venue_id()) and (select private.app_role()) = 'owner')) with check ((select private.is_superadmin()) or (id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'))"
# F122 (AS-039): profiles_select USING bez venue_is_live -> probe 'profiles' mora pasti.
statusmut "profiles_select" "profiles" \
  "alter policy profiles_select on public.profiles using ((select private.is_superadmin()) or id = (select auth.uid()) or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'))"

# F225 (AS-024/057/060): testovi opasnih putanja moraju pasti na pokvarenoj bazi.
extramut() { # ime mutacija.sql vracanje.sql fajl test
  local v
  echo "== mutacija: $1 -> $5"
  EXTRA_UNDO="$3"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q -f "$2" || exit 1
  v=$(readverdict "$4" "$5")
  if [ "$v" = "KILLED" ]; then echo "OK: MUTACIJA $1 -> pao $5"
  else echo "FAIL: mutacija $1 nije uhvacena u $5 (verdikt: ${v:-nema})"; fail=1; fi
  restore || exit 1
  v=$(readverdict "$4" "$5")
  if [ "$v" = "PASSED" ]; then echo "OK: $5 prolazi poslije vracanja"
  else echo "FAIL: $5 ne prolazi poslije vracanja (verdikt: ${v:-nema})"; fail=1; fi
}
ORPHANDEF="select pg_get_functiondef('public.orphan_owner_auth_user_id(text)'::regprocedure)"
psql "$DB_URL" -At -v ON_ERROR_STOP=1 -c "$ORPHANDEF" > "$WORK/orphan.sql" || exit 1
grep -vi "not exists" "$WORK/orphan.sql" > "$WORK/orphan-mut.sql"
if cmp -s "$WORK/orphan.sql" "$WORK/orphan-mut.sql"; then echo "FAIL: uslov 'nema profil' nije pronadjen u funkciji"; exit 1; fi
extramut orphan_without_profile_condition "$WORK/orphan-mut.sql" "$WORK/orphan.sql" \
  tests/unit/AS-024-orphan-owner-local.test.ts test_AS_024_old_account_with_profile_is_never_returned
C=tests/unit/AS-057-AS-060-db-exposure-catalog.test.ts
echo "create function public.mutation_probe() returns int language sql as 'select 1';" > "$WORK/fn.sql"
echo "drop function if exists public.mutation_probe();" > "$WORK/fn-undo.sql"
extramut new_public_function "$WORK/fn.sql" "$WORK/fn-undo.sql" "$C" test_AS_057_AS_060_only_allow_listed_functions_are_callable_by_anon_and_signed_in_users
echo "create view public.mutation_probe_view as select id from public.orders; grant select on public.mutation_probe_view to anon;" > "$WORK/view.sql"
echo "drop view if exists public.mutation_probe_view;" > "$WORK/view-undo.sql"
extramut new_anon_view "$WORK/view.sql" "$WORK/view-undo.sql" "$C" test_AS_057_AS_060_no_view_is_reachable_by_anon_or_signed_in_users
if [ "$(psql "$DB_URL" -At -c "$ORPHANDEF")" != "$(cat "$WORK/orphan.sql")" ]; then echo "FAIL: orphan funkcija nije vracena"; fail=1; fi

# Politike su na kraju tacno kao na pocetku.
HASH1=$(psql "$DB_URL" -At -c "$POLDEF" | md5sum | cut -d' ' -f1)
if [ "$HASH0" = "$HASH1" ]; then echo "OK: definicije politika identicne pocetnim"; else echo "FAIL: definicije politika se razlikuju od pocetnih"; fail=1; fi
exit $fail
