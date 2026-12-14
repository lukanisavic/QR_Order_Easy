-- F114 (FU-2): status lokala se provjerava u bazi; fail closed.
-- Vlasnik/zaposleni imaju pristup samo dok je njihov lokal 'trial' ili 'active'. Superadmin se ne mijenja.
-- venues_select i profiles_select ostaju nepromijenjeni: korisnik mora moći pročitati vlastiti lokal/profil da bi aplikacija vidjela status.
create function private.venue_is_live() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select v.status in ('trial', 'active')
    from public.profiles p join public.venues v on v.id = p.venue_id
    where p.id = auth.uid()
  ), false)
$$;
revoke all on function private.venue_is_live() from public, anon;
grant execute on function private.venue_is_live() to authenticated, service_role;

-- ===== venues (samo update) =====
drop policy venues_update on public.venues;
create policy venues_update on public.venues for update to authenticated
  using ((select private.is_superadmin())
         or (id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())))
  with check ((select private.is_superadmin())
         or (id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));

-- ===== categories =====
drop policy categories_select on public.categories;
drop policy categories_insert on public.categories;
drop policy categories_update on public.categories;
drop policy categories_delete on public.categories;
create policy categories_select on public.categories for select to authenticated
  using ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())));
create policy categories_insert on public.categories for insert to authenticated
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));
create policy categories_update on public.categories for update to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())))
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));
create policy categories_delete on public.categories for delete to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));

-- ===== products =====
drop policy products_select on public.products;
drop policy products_insert on public.products;
drop policy products_update on public.products;
drop policy products_delete on public.products;
create policy products_select on public.products for select to authenticated
  using ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())));
create policy products_insert on public.products for insert to authenticated
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));
create policy products_update on public.products for update to authenticated
  using ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())))
  with check ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())));
create policy products_delete on public.products for delete to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));

-- ===== tables =====
drop policy tables_select on public.tables;
drop policy tables_insert on public.tables;
drop policy tables_update on public.tables;
drop policy tables_delete on public.tables;
create policy tables_select on public.tables for select to authenticated
  using ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())));
create policy tables_insert on public.tables for insert to authenticated
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));
create policy tables_update on public.tables for update to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())))
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));
create policy tables_delete on public.tables for delete to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));

-- ===== orders =====
drop policy orders_select on public.orders;
drop policy orders_insert on public.orders;
drop policy orders_update on public.orders;
drop policy orders_delete on public.orders;
create policy orders_select on public.orders for select to authenticated
  using ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())));
create policy orders_insert on public.orders for insert to authenticated
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));
create policy orders_update on public.orders for update to authenticated
  using ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())))
  with check ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())));
create policy orders_delete on public.orders for delete to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));

-- ===== order_items =====
drop policy order_items_select on public.order_items;
drop policy order_items_insert on public.order_items;
drop policy order_items_update on public.order_items;
drop policy order_items_delete on public.order_items;
create policy order_items_select on public.order_items for select to authenticated
  using ((select private.is_superadmin()) or ((select private.venue_is_live()) and exists (
    select 1 from public.orders o where o.id = order_items.order_id and o.venue_id = (select private.app_venue_id()))));
create policy order_items_insert on public.order_items for insert to authenticated
  with check ((select private.is_superadmin()) or (
    (select private.app_role()) = 'owner' and (select private.venue_is_live()) and exists (
      select 1 from public.orders o where o.id = order_items.order_id and o.venue_id = (select private.app_venue_id()))));
create policy order_items_update on public.order_items for update to authenticated
  using ((select private.is_superadmin()) or (
    (select private.app_role()) = 'owner' and (select private.venue_is_live()) and exists (
      select 1 from public.orders o where o.id = order_items.order_id and o.venue_id = (select private.app_venue_id()))))
  with check ((select private.is_superadmin()) or (
    (select private.app_role()) = 'owner' and (select private.venue_is_live()) and exists (
      select 1 from public.orders o where o.id = order_items.order_id and o.venue_id = (select private.app_venue_id()))));
create policy order_items_delete on public.order_items for delete to authenticated
  using ((select private.is_superadmin()) or (
    (select private.app_role()) = 'owner' and (select private.venue_is_live()) and exists (
      select 1 from public.orders o where o.id = order_items.order_id and o.venue_id = (select private.app_venue_id()))));

-- ===== service_requests =====
drop policy service_requests_select on public.service_requests;
drop policy service_requests_insert on public.service_requests;
drop policy service_requests_update on public.service_requests;
drop policy service_requests_delete on public.service_requests;
create policy service_requests_select on public.service_requests for select to authenticated
  using ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())));
create policy service_requests_insert on public.service_requests for insert to authenticated
  with check ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));
create policy service_requests_update on public.service_requests for update to authenticated
  using ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())))
  with check ((select private.is_superadmin()) or (venue_id = (select private.app_venue_id()) and (select private.venue_is_live())));
create policy service_requests_delete on public.service_requests for delete to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner' and (select private.venue_is_live())));
