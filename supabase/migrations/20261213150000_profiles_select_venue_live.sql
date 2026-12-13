-- F122 (FU-2, AS-039): vlasnik lokala koji nije trial/active više ne čita profile osoblja.
-- Grana id = auth.uid() ostaje: korisnik uvijek može pročitati vlastiti red (aplikacija treba status lokala).
drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using ((select private.is_superadmin())
         or id = (select auth.uid())
         or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));
