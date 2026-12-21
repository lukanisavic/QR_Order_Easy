-- F167 (M6 scrutiny FU-4 h): products_guard postaje dozvoljena lista (allow-list).
-- Ko nije vlasnik (zaposleni) smije promijeniti SAMO is_unavailable ("nema trenutno"); svaka druga kolona, i buduća,
-- ostaje zaključana bez izmjene okidača. Superadmin i vlasnik se ne ograničavaju ovdje (RLS ih ograničava po lokalu).
create or replace function private.products_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null
     and not (select private.is_superadmin())
     and (select private.app_role()) is distinct from 'owner' then
    if (to_jsonb(new) - 'is_unavailable') is distinct from (to_jsonb(old) - 'is_unavailable') then
      raise exception 'Zaposleni smije mijenjati samo "nema trenutno"' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
