-- F115 (FU-3): dubinska zaštita. profiles_update WITH CHECK sada i sam sprječava promjenu venue_id
-- (uz profiles_guard okidač), pa jedna izmjena ne može otvoriti pristup tuđem lokalu.
drop policy profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using ((select private.is_superadmin()) or id = (select auth.uid()))
  with check ((select private.is_superadmin())
    or (id = (select auth.uid()) and venue_id is not distinct from (select private.app_venue_id())));
