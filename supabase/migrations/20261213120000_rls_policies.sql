-- F011: RLS politike za sve tabele. anon nema direktan pristup; gost ide preko RPC funkcija (kasnije).
-- Pomoćne funkcije su u šemi "private" (nije izložena kroz API).
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create function private.app_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = auth.uid()
$$;

create function private.app_venue_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.venue_id from public.profiles p where p.id = auth.uid()
$$;

create function private.is_superadmin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role = 'superadmin' from public.profiles p where p.id = auth.uid()), false)
$$;

revoke all on function private.app_role(), private.app_venue_id(), private.is_superadmin() from public, anon;
grant execute on function private.app_role(), private.app_venue_id(), private.is_superadmin() to authenticated, service_role;

-- ===== venues =====
create policy venues_select on public.venues for select to authenticated
  using ((select private.is_superadmin()) or id = (select private.app_venue_id()));
create policy venues_insert on public.venues for insert to authenticated
  with check ((select private.is_superadmin()));
create policy venues_update on public.venues for update to authenticated
  using ((select private.is_superadmin())
         or (id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'))
  with check ((select private.is_superadmin())
         or (id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));
create policy venues_delete on public.venues for delete to authenticated
  using ((select private.is_superadmin()));

-- vlasnik smije mijenjati samo naziv, logo i boju; status/probni period/plaćanje samo superadmin
create function private.venues_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not (select private.is_superadmin()) then
    if new.id is distinct from old.id or new.status is distinct from old.status
       or new.trial_ends_at is distinct from old.trial_ends_at
       or new.paid_until is distinct from old.paid_until
       or new.created_at is distinct from old.created_at then
      raise exception 'Nedozvoljena izmjena polja lokala' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger venues_guard_trg before update on public.venues
  for each row execute function private.venues_guard();

-- ===== profiles =====
create policy profiles_select on public.profiles for select to authenticated
  using ((select private.is_superadmin())
         or id = (select auth.uid())
         or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));
create policy profiles_update on public.profiles for update to authenticated
  using ((select private.is_superadmin()) or id = (select auth.uid()))
  with check ((select private.is_superadmin()) or id = (select auth.uid()));
create policy profiles_insert on public.profiles for insert to authenticated
  with check ((select private.is_superadmin()));
create policy profiles_delete on public.profiles for delete to authenticated
  using ((select private.is_superadmin()));

-- običan korisnik smije mijenjati samo svoj prikazni naziv (ne ulogu, lokal ni korisničko ime)
create function private.profiles_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not (select private.is_superadmin()) then
    if new.id is distinct from old.id or new.role is distinct from old.role
       or new.venue_id is distinct from old.venue_id or new.username is distinct from old.username
       or new.created_at is distinct from old.created_at then
      raise exception 'Nedozvoljena izmjena profila' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger profiles_guard_trg before update on public.profiles
  for each row execute function private.profiles_guard();

-- ===== categories =====
create policy categories_select on public.categories for select to authenticated
  using ((select private.is_superadmin()) or venue_id = (select private.app_venue_id()));
create policy categories_insert on public.categories for insert to authenticated
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));
create policy categories_update on public.categories for update to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'))
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));
create policy categories_delete on public.categories for delete to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));

-- ===== products =====
create policy products_select on public.products for select to authenticated
  using ((select private.is_superadmin()) or venue_id = (select private.app_venue_id()));
create policy products_insert on public.products for insert to authenticated
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));
-- zaposleni smije update svog lokala, ali okidač dozvoljava samo is_unavailable
create policy products_update on public.products for update to authenticated
  using ((select private.is_superadmin()) or venue_id = (select private.app_venue_id()))
  with check ((select private.is_superadmin()) or venue_id = (select private.app_venue_id()));
create policy products_delete on public.products for delete to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));

create function private.products_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and (select private.app_role()) = 'staff' then
    if new.id is distinct from old.id or new.venue_id is distinct from old.venue_id
       or new.category_id is distinct from old.category_id or new.name is distinct from old.name
       or new.description is distinct from old.description or new.price is distinct from old.price
       or new.is_hidden is distinct from old.is_hidden or new.position is distinct from old.position
       or new.created_at is distinct from old.created_at then
      raise exception 'Zaposleni smije mijenjati samo "nema trenutno"' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger products_guard_trg before update on public.products
  for each row execute function private.products_guard();

-- ===== tables =====
create policy tables_select on public.tables for select to authenticated
  using ((select private.is_superadmin()) or venue_id = (select private.app_venue_id()));
create policy tables_insert on public.tables for insert to authenticated
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));
create policy tables_update on public.tables for update to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'))
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));
create policy tables_delete on public.tables for delete to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));

-- ===== orders =====
create policy orders_select on public.orders for select to authenticated
  using ((select private.is_superadmin()) or venue_id = (select private.app_venue_id()));
create policy orders_insert on public.orders for insert to authenticated
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));
create policy orders_update on public.orders for update to authenticated
  using ((select private.is_superadmin()) or venue_id = (select private.app_venue_id()))
  with check ((select private.is_superadmin()) or venue_id = (select private.app_venue_id()));
create policy orders_delete on public.orders for delete to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));

-- zaposleni/vlasnik mijenjaju samo tok statusa, ne sadržaj porudžbine
create function private.orders_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not (select private.is_superadmin()) then
    if new.id is distinct from old.id or new.venue_id is distinct from old.venue_id
       or new.table_id is distinct from old.table_id or new.device_token is distinct from old.device_token
       or new.note is distinct from old.note or new.created_at is distinct from old.created_at
       or new.order_day is distinct from old.order_day or new.daily_number is distinct from old.daily_number then
      raise exception 'Nedozvoljena izmjena porudžbine' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger orders_guard_trg before update on public.orders
  for each row execute function private.orders_guard();

-- ===== order_items (nema venue_id: preko porudžbine) =====
create policy order_items_select on public.order_items for select to authenticated
  using ((select private.is_superadmin()) or exists (
    select 1 from public.orders o where o.id = order_items.order_id and o.venue_id = (select private.app_venue_id())));
create policy order_items_insert on public.order_items for insert to authenticated
  with check ((select private.is_superadmin()) or (
    (select private.app_role()) = 'owner' and exists (
      select 1 from public.orders o where o.id = order_items.order_id and o.venue_id = (select private.app_venue_id()))));
create policy order_items_update on public.order_items for update to authenticated
  using ((select private.is_superadmin()) or (
    (select private.app_role()) = 'owner' and exists (
      select 1 from public.orders o where o.id = order_items.order_id and o.venue_id = (select private.app_venue_id()))))
  with check ((select private.is_superadmin()) or (
    (select private.app_role()) = 'owner' and exists (
      select 1 from public.orders o where o.id = order_items.order_id and o.venue_id = (select private.app_venue_id()))));
create policy order_items_delete on public.order_items for delete to authenticated
  using ((select private.is_superadmin()) or (
    (select private.app_role()) = 'owner' and exists (
      select 1 from public.orders o where o.id = order_items.order_id and o.venue_id = (select private.app_venue_id()))));

-- ===== service_requests =====
create policy service_requests_select on public.service_requests for select to authenticated
  using ((select private.is_superadmin()) or venue_id = (select private.app_venue_id()));
create policy service_requests_insert on public.service_requests for insert to authenticated
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));
create policy service_requests_update on public.service_requests for update to authenticated
  using ((select private.is_superadmin()) or venue_id = (select private.app_venue_id()))
  with check ((select private.is_superadmin()) or venue_id = (select private.app_venue_id()));
create policy service_requests_delete on public.service_requests for delete to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));

create function private.service_requests_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not (select private.is_superadmin()) then
    if new.id is distinct from old.id or new.venue_id is distinct from old.venue_id
       or new.table_id is distinct from old.table_id or new.device_token is distinct from old.device_token
       or new.kind is distinct from old.kind or new.created_at is distinct from old.created_at then
      raise exception 'Nedozvoljena izmjena zahtjeva' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger service_requests_guard_trg before update on public.service_requests
  for each row execute function private.service_requests_guard();

-- ===== realtime =====
do $$
declare t text;
begin
  foreach t in array array['orders', 'service_requests', 'products'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
