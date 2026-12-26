#!/usr/bin/env bash
# Čita URL i ključeve lokalnog Supabase steka i izvozi ih u GITHUB_ENV (vrijednosti se maskiraju u logu).
set -euo pipefail
supabase status -o env > "$RUNNER_TEMP/supabase.env"
get() { grep -E "^$1=" "$RUNNER_TEMP/supabase.env" | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
URL=$(get API_URL)
PUB=$(get PUBLISHABLE_KEY); [ -n "$PUB" ] || PUB=$(get ANON_KEY)
SEC=$(get SECRET_KEY); [ -n "$SEC" ] || SEC=$(get SERVICE_ROLE_KEY)
# F225: direktna veza na lokalni stek (katalog i orphan testovi); standardna lozinka lokalnog steka, nije tajna.
DB=$(get DB_URL)
for v in "$URL" "$PUB" "$SEC" "$DB"; do [ -n "$v" ] || { echo "Nedostaje URL ili ključ iz supabase status"; exit 1; }; done
echo "::add-mask::$PUB"
echo "::add-mask::$SEC"
{
  echo "NEXT_PUBLIC_SUPABASE_URL=$URL"
  echo "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$PUB"
  echo "SUPABASE_SECRET_KEY=$SEC"
  echo "SUPABASE_DB_URL=$DB"
} >> "$GITHUB_ENV"
