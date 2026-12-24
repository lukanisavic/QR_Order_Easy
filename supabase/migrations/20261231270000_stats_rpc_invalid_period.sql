-- F178 (AS-150, AS-153): RPC-ovi za zbirove statistike dižu grešku za nepoznat p_period umjesto da tiho vrate prazan rezultat.
-- Potpis, SECURITY INVOKER i dozvole ostaju isti; samo tijelo prelazi na plpgsql sa provjerom.
create or replace function public.stats_product_totals(p_venue_id uuid, p_from date, p_to date, p_period text)
returns table (period_start date, product_name text, quantity bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if p_period is null or p_period not in ('week', 'month') then
    raise exception 'invalid p_period: %', coalesce(p_period, 'null') using errcode = '22023';
  end if;
  return query
  select date_trunc(p_period, s.day::timestamp)::date as period_start,
         s.product_name,
         sum(s.quantity)::bigint as quantity
  from public.daily_product_stats s
  where s.venue_id = p_venue_id and s.day >= p_from and s.day <= p_to
  group by 1, 2
  order by 1 desc, 3 desc, 2;
end
$$;

create or replace function public.stats_venue_totals(p_venue_id uuid, p_from date, p_to date, p_period text)
returns table (period_start date, orders_count bigint, served_count bigint, rejected_count bigint, serve_seconds_sum bigint)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if p_period is null or p_period not in ('week', 'month') then
    raise exception 'invalid p_period: %', coalesce(p_period, 'null') using errcode = '22023';
  end if;
  return query
  select date_trunc(p_period, s.day::timestamp)::date as period_start,
         sum(s.orders_count)::bigint, sum(s.served_count)::bigint, sum(s.rejected_count)::bigint, sum(s.serve_seconds_sum)::bigint
  from public.daily_venue_stats s
  where s.venue_id = p_venue_id and s.day >= p_from and s.day <= p_to
  group by 1
  order by 1 desc;
end
$$;

revoke all on function public.stats_product_totals(uuid, date, date, text) from public, anon;
revoke all on function public.stats_venue_totals(uuid, date, date, text) from public, anon;
grant execute on function public.stats_product_totals(uuid, date, date, text) to authenticated;
grant execute on function public.stats_venue_totals(uuid, date, date, text) to authenticated;
