-- F008: privilegije (tabele napravljene bez podrazumijevanih grantova). RLS i dalje filtrira redove;
-- authenticated nema politika do F011, anon nema nikakav pristup.
grant select, insert, update, delete on public.venues to service_role;
grant select, insert, update, delete on public.profiles to service_role;
grant select, insert, update, delete on public.venues to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
