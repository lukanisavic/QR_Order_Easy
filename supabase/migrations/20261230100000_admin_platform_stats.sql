-- F073: zbirna statistika platforme za superadmina (AS-052).
-- Jedan upit: broj lokala po statusu + ukupan broj porudžbina iz dnevnih tabela (ne čita orders).
-- SECURITY INVOKER + eksplicitna provjera uloge; RLS je druga linija odbrane.
create function public.admin_platform_stats() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_venues jsonb;
  v_orders bigint;
begin
  if not (select private.is_superadmin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) into v_venues
    from (select status::text as status, count(*) as n from public.venues group by status) s;
  select coalesce(sum(orders_count), 0) into v_orders from public.daily_venue_stats;
  return jsonb_build_object('venues_by_status', v_venues, 'orders_total', v_orders);
end $$;
revoke all on function public.admin_platform_stats() from public, anon;
grant execute on function public.admin_platform_stats() to authenticated;
