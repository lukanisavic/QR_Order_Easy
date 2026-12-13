-- F100 (AS-182): sto sa aktivnom porudžbinom se ne briše; brisanje stola NE briše istoriju porudžbina.
-- Odluka: orders.table_id postaje nullable (on delete set null (table_id)) + snimak naziva stola (table_name).
alter table public.orders add column table_name text check (table_name is null or char_length(table_name) <= 80);
update public.orders o set table_name = left(t.name, 80) from public.tables t where t.id = o.table_id and t.venue_id = o.venue_id;

alter table public.orders alter column table_id drop not null;
alter table public.orders drop constraint orders_table_fk;
alter table public.orders add constraint orders_table_fk foreign key (table_id, venue_id)
  references public.tables (id, venue_id) on delete set null (table_id);

-- snimak naziva stola pri unosu porudžbine
create function public.orders_snapshot_table_name() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.table_id is not null and new.table_name is null then
    select left(name, 80) into new.table_name from public.tables where id = new.table_id and venue_id = new.venue_id;
  end if;
  return new;
end $$;
create trigger orders_snapshot_table_name_trg before insert on public.orders
  for each row execute function public.orders_snapshot_table_name();

-- guard: table_id se smije promijeniti samo u NULL (referencijalna akcija brisanja stola)
create or replace function private.orders_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not (select private.is_superadmin()) then
    if new.id is distinct from old.id or new.venue_id is distinct from old.venue_id
       or (new.table_id is distinct from old.table_id and new.table_id is not null)
       or new.device_token is distinct from old.device_token
       or new.note is distinct from old.note or new.created_at is distinct from old.created_at
       or new.order_day is distinct from old.order_day or new.daily_number is distinct from old.daily_number then
      raise exception 'Nedozvoljena izmjena porudžbine' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

-- prije brisanja stola: osvježi snimak naziva; prijavljeni korisnik ne smije obrisati sto sa aktivnom porudžbinom
create function public.tables_before_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not (select private.is_superadmin())
     and exists (select 1 from public.orders where table_id = old.id and venue_id = old.venue_id and status not in ('served', 'rejected')) then
    raise exception 'Sto ima aktivne porudžbine' using errcode = 'P0001';
  end if;
  update public.orders set table_name = left(old.name, 80) where table_id = old.id and venue_id = old.venue_id;
  return old;
end $$;
revoke all on function public.tables_before_delete() from public, anon, authenticated;
create trigger tables_before_delete_trg before delete on public.tables
  for each row execute function public.tables_before_delete();
