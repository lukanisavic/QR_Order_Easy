-- F067: dnevna statistika koja ostaje zauvijek (AS-142, AS-153).
-- Redovi se ne vezuju stranim ključem za porudžbine, pa preživljavaju kasnije brisanje detalja starih porudžbina (F068);
-- brišu se samo sa lokalom (on delete cascade). Dan je po Europe/Podgorica (isto kao dnevni broj porudžbine).
-- Upis radi isključivo okidač (SECURITY DEFINER); niko iz aplikacije ne može da piše u ove tabele.
-- Svaka porudžbina se broji najviše jednom (orders.stats_counted_at), pa ponovljen prelaz/ponovo pokretanje ne udvostručuje.

create table public.daily_venue_stats (
  venue_id uuid not null references public.venues (id) on delete cascade,
  day date not null,
  orders_count integer not null default 0 check (orders_count >= 0),
  served_count integer not null default 0 check (served_count >= 0),
  rejected_count integer not null default 0 check (rejected_count >= 0),
  serve_seconds_sum bigint not null default 0 check (serve_seconds_sum >= 0),
  updated_at timestamptz not null default now(),
  primary key (venue_id, day)
);

create table public.daily_product_stats (
  venue_id uuid not null references public.venues (id) on delete cascade,
  day date not null,
  product_name text not null check (char_length(btrim(product_name)) between 1 and 120),
  quantity integer not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (venue_id, day, product_name)
);

alter table public.orders add column stats_counted_at timestamptz;

alter table public.daily_venue_stats enable row level security;
alter table public.daily_product_stats enable row level security;

-- Samo čitanje: vlasnik svog lokala i superadmin. Nema politika za upis; privilegije za upis su oduzete.
create policy daily_venue_stats_select on public.daily_venue_stats for select to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));
create policy daily_product_stats_select on public.daily_product_stats for select to authenticated
  using ((select private.is_superadmin())
    or (venue_id = (select private.app_venue_id()) and (select private.app_role()) = 'owner'));

revoke all on public.daily_venue_stats, public.daily_product_stats from public, anon, authenticated;
grant select on public.daily_venue_stats, public.daily_product_stats to authenticated;
grant select, insert, update, delete on public.daily_venue_stats, public.daily_product_stats to service_role;

-- Upis jedne završene (posluženo/odbijeno) porudžbine u dnevne zbirove.
create function private.record_order_stats(
  p_order_id uuid, p_venue_id uuid, p_status public.order_status, p_created_at timestamptz,
  p_served_at timestamptz, p_rejected_at timestamptz
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_at timestamptz := coalesce(case when p_status = 'served' then p_served_at else p_rejected_at end, now());
  v_day date := (v_at at time zone 'Europe/Podgorica')::date;
  v_secs bigint := case when p_status = 'served'
    then greatest(0, floor(extract(epoch from (v_at - p_created_at))))::bigint else 0 end;
begin
  insert into public.daily_venue_stats as s (venue_id, day, orders_count, served_count, rejected_count, serve_seconds_sum)
  values (p_venue_id, v_day, 1, (p_status = 'served')::int, (p_status = 'rejected')::int, v_secs)
  on conflict (venue_id, day) do update set
    orders_count = s.orders_count + 1,
    served_count = s.served_count + excluded.served_count,
    rejected_count = s.rejected_count + excluded.rejected_count,
    serve_seconds_sum = s.serve_seconds_sum + excluded.serve_seconds_sum,
    updated_at = now();

  if p_status = 'served' then
    insert into public.daily_product_stats as ps (venue_id, day, product_name, quantity)
    select p_venue_id, v_day, i.name_snapshot, sum(i.quantity)::int
      from public.order_items i where i.order_id = p_order_id
     group by i.name_snapshot
    on conflict (venue_id, day, product_name) do update
      set quantity = ps.quantity + excluded.quantity, updated_at = now();
  end if;
end $$;
revoke all on function private.record_order_stats(uuid, uuid, public.order_status, timestamptz, timestamptz, timestamptz)
  from public, anon, authenticated;

-- SECURITY DEFINER: okidač se izvršava i za klijenta (authenticated) koji nema pravo na record_order_stats.
-- BEFORE okidač (po abecedi iza orders_flow_trg, pa su served_at/rejected_at već upisani).
create function private.orders_count_stats() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    -- oznaku "već ubrojano" klijent ne može da mijenja
    new.stats_counted_at := old.stats_counted_at;
  else
    new.stats_counted_at := null;
  end if;
  if new.status in ('served', 'rejected') and new.stats_counted_at is null
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    perform private.record_order_stats(new.id, new.venue_id, new.status, new.created_at, new.served_at, new.rejected_at);
    new.stats_counted_at := now();
  end if;
  return new;
end $$;
create trigger orders_stats_trg before insert or update on public.orders
  for each row execute function private.orders_count_stats();

-- Popuna za već završene porudžbine (jednokratno; označene su pa se ne broje ponovo).
alter table public.orders disable trigger orders_stats_trg;
do $$
declare r record;
begin
  for r in select id, venue_id, status, created_at, served_at, rejected_at from public.orders
            where status in ('served', 'rejected') and stats_counted_at is null order by created_at loop
    perform private.record_order_stats(r.id, r.venue_id, r.status, r.created_at, r.served_at, r.rejected_at);
    update public.orders set stats_counted_at = now() where id = r.id;
  end loop;
end $$;
alter table public.orders enable trigger orders_stats_trg;
