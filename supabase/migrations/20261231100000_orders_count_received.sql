-- F169 (AS-149, AS-154; M7 scrutiny FU-1): "broj porudžbina" = porudžbine PRIMLJENE u danu (created_at, Europe/Podgorica),
-- bez odbijenih (usklađeno sa AS-152). Otvorene (pending/accepted/preparing/ready) se broje odmah, pri prijemu.
-- Upis ostaje u dnevnoj tabeli pa broj preživljava brisanje starih porudžbina (F068).
-- Idempotentnost: okidač poredi stanje prije/poslije ("broji se" = status <> 'rejected', dan = created_at), pa se
-- ponovljen događaj (npr. UPDATE bez promjene) ne broji dvaput niti umanjuje dvaput. Prihod/najprodavaniji/vrijeme posluženja se
-- i dalje upisuju po danu posluženja (record_order_stats), ali više ne diraju orders_count.

create or replace function private.record_order_stats(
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
  values (p_venue_id, v_day, 0, (p_status = 'served')::int, (p_status = 'rejected')::int, v_secs)
  on conflict (venue_id, day) do update set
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

create function private.bump_orders_received(p_venue_id uuid, p_created_at timestamptz, p_delta int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_day date := (p_created_at at time zone 'Europe/Podgorica')::date;
begin
  insert into public.daily_venue_stats as s (venue_id, day, orders_count)
  values (p_venue_id, v_day, greatest(0, p_delta))
  on conflict (venue_id, day) do update
    set orders_count = greatest(0, s.orders_count + p_delta), updated_at = now();
  -- prazan red (sve nule) nema šta da čuva; to se dešava kad se porudžbina odbije ili joj se promijeni dan prijema
  if p_delta < 0 then
    delete from public.daily_venue_stats
     where venue_id = p_venue_id and day = v_day
       and orders_count = 0 and served_count = 0 and rejected_count = 0 and serve_seconds_sum = 0;
  end if;
end $$;
revoke all on function private.bump_orders_received(uuid, timestamptz, int) from public, anon, authenticated;

create or replace function private.orders_count_stats() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_before boolean := tg_op = 'UPDATE' and old.status <> 'rejected';
  v_after boolean := new.status <> 'rejected';
begin
  if tg_op = 'UPDATE' then
    new.stats_counted_at := old.stats_counted_at;
  else
    new.stats_counted_at := null;
  end if;

  -- primljene porudžbine po danu prijema (bez odbijenih); promjena stanja se poredi, pa nema duplog brojanja
  if v_before and (not v_after or new.created_at is distinct from old.created_at
        and (old.created_at at time zone 'Europe/Podgorica')::date <> (new.created_at at time zone 'Europe/Podgorica')::date) then
    perform private.bump_orders_received(old.venue_id, old.created_at, -1);
    v_before := false;
  end if;
  if v_after and not v_before then
    perform private.bump_orders_received(new.venue_id, new.created_at, 1);
  end if;

  if new.status in ('served', 'rejected') and new.stats_counted_at is null
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    perform private.record_order_stats(new.id, new.venue_id, new.status, new.created_at, new.served_at, new.rejected_at);
    new.stats_counted_at := now();
  end if;
  return new;
end $$;

-- Popuna (jednokratna migracija). Stari redovi su brojali završene (posluženo+odbijeno) po danu završetka.
-- 1) Za dane čije porudžbine više ne postoje (stariji od 7 dana) tačan dan prijema nije poznat: broj = posluženo tog dana
--    (odbijene se ne računaju; dan završetka služi kao najbolja procjena).
update public.daily_venue_stats set orders_count = served_count;
-- 2) Porudžbine koje još postoje: broje se na dan prijema; poslužene se prvo uklanjaju sa dana posluženja pa dodaju na dan prijema.
do $$
declare r record;
begin
  for r in select venue_id, created_at, served_at, status from public.orders where status <> 'rejected' loop
    if r.status = 'served' then
      update public.daily_venue_stats set orders_count = greatest(0, orders_count - 1)
       where venue_id = r.venue_id and day = (coalesce(r.served_at, r.created_at) at time zone 'Europe/Podgorica')::date;
    end if;
    perform private.bump_orders_received(r.venue_id, r.created_at, 1);
  end loop;
end $$;
