-- F176 (AS-150, AS-153): sedmični/mjesečni zbirovi statistike se računaju u SQL-u, pa PostgREST ograničenje
-- od 1000 redova ne odsijeca najnovije dane. SECURITY INVOKER: važe iste RLS politike kao za direktno čitanje
-- (vlasnik tog lokala i superadmin; ostali dobijaju prazan rezultat).
create or replace function public.stats_product_totals(p_venue_id uuid, p_from date, p_to date, p_period text)
returns table (period_start date, product_name text, quantity bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select date_trunc(case when p_period = 'month' then 'month' else 'week' end, s.day::timestamp)::date as period_start,
         s.product_name,
         sum(s.quantity)::bigint as quantity
  from public.daily_product_stats s
  where s.venue_id = p_venue_id and s.day >= p_from and s.day <= p_to
    and p_period in ('week', 'month')
  group by 1, 2
  order by 1 desc, 3 desc, 2
$$;

create or replace function public.stats_venue_totals(p_venue_id uuid, p_from date, p_to date, p_period text)
returns table (period_start date, orders_count bigint, served_count bigint, rejected_count bigint, serve_seconds_sum bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select date_trunc(case when p_period = 'month' then 'month' else 'week' end, s.day::timestamp)::date as period_start,
         sum(s.orders_count)::bigint, sum(s.served_count)::bigint, sum(s.rejected_count)::bigint, sum(s.serve_seconds_sum)::bigint
  from public.daily_venue_stats s
  where s.venue_id = p_venue_id and s.day >= p_from and s.day <= p_to
    and p_period in ('week', 'month')
  group by 1
  order by 1 desc
$$;

revoke all on function public.stats_product_totals(uuid, date, date, text) from public, anon;
revoke all on function public.stats_venue_totals(uuid, date, date, text) from public, anon;
grant execute on function public.stats_product_totals(uuid, date, date, text) to authenticated;
grant execute on function public.stats_venue_totals(uuid, date, date, text) to authenticated;
