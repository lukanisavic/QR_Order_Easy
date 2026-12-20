-- F056: zaposleni ne smije mijenjati display_name (upisuje se u accepted_by_name pri prihvatanju porudžbine).
-- Samo superadmin i servisna sesija (auth.uid() je null) smiju mijenjati ime. Prazno/razmaci u imenu -> koristi se username.
create or replace function private.profiles_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not (select private.is_superadmin()) then
    if new.id is distinct from old.id or new.role is distinct from old.role
       or new.venue_id is distinct from old.venue_id or new.username is distinct from old.username
       or new.display_name is distinct from old.display_name
       or new.created_at is distinct from old.created_at then
      raise exception 'Nedozvoljena izmjena profila' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create or replace function public.orders_snapshot_staff_names() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.accepted_by is not null and new.accepted_by_name is null then
    select left(coalesce(nullif(btrim(display_name), ''), username::text), 80) into new.accepted_by_name
      from public.profiles where id = new.accepted_by;
  end if;
  if new.served_by is not null and new.served_by_name is null then
    select left(coalesce(nullif(btrim(display_name), ''), username::text), 80) into new.served_by_name
      from public.profiles where id = new.served_by;
  end if;
  return new;
end $$;
