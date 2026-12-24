-- F139 (AS-088, AS-038, AS-182): M4 hardening bundle.

-- 1) orders_guard: table_id -> NULL i promjena table_name dozvoljeni su samo iz drugog triggera
--    (FK akcija "on delete set null" i tables_before_delete), nikad direktnim UPDATE-om prijavljenog korisnika.
--    pg_trigger_depth() je 1 unutar samog guard-a pri direktnom UPDATE-u, a >= 2 kad ga je pozvao drugi trigger.
create or replace function private.orders_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not (select private.is_superadmin()) then
    if new.id is distinct from old.id or new.venue_id is distinct from old.venue_id
       or (new.table_id is distinct from old.table_id and (new.table_id is not null or pg_trigger_depth() < 2))
       or (new.table_name is distinct from old.table_name and pg_trigger_depth() < 2)
       or new.device_token is distinct from old.device_token
       or new.note is distinct from old.note or new.created_at is distinct from old.created_at
       or new.order_day is distinct from old.order_day or new.daily_number is distinct from old.daily_number then
      raise exception 'Nedozvoljena izmjena porudžbine' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

-- 2) categories: (venue_id, position) jedinstveno (odgođeno do kraja transakcije, kao reorder_categories).
--    position = 0 je "dodaj na kraj": trigger dodjeljuje max+1 pa umetanja bez eksplicitne pozicije ne kolidiraju.
create function public.categories_assign_position() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.position = 0 then
    select coalesce(max(position), 0) + 1 into new.position from public.categories where venue_id = new.venue_id;
  end if;
  return new;
end $$;
revoke all on function public.categories_assign_position() from public, anon, authenticated;
create trigger categories_assign_position_trg before insert on public.categories
  for each row execute function public.categories_assign_position();
alter table public.categories add constraint categories_venue_position_key
  unique (venue_id, position) deferrable initially deferred;

-- 3) tables.token: prijavljeni korisnici (vlasnik direktnim PostgREST insert-om) ne biraju token;
--    dobija se podrazumijevani CSPRNG base62 od 22 znaka. Servisna uloga / direktna veza mogu zadati svoj.
--    Postojeći (stari 64-hex) tokeni se ne diraju.
create function public.tables_token_on_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.token := private.new_table_token();
  end if;
  return new;
end $$;
revoke all on function public.tables_token_on_insert() from public, anon, authenticated;
create trigger tables_token_on_insert_trg before insert on public.tables
  for each row execute function public.tables_token_on_insert();
