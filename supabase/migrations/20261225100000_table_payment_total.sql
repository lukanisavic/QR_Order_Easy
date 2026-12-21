-- F098 (AS-180): ukupan iznos stola uz zahtjev za plaćanje.
-- Sto je "slobodan" (AS-136) kad nema aktivnih porudžbina (pending/accepted/preparing/ready) ni otvorenih poziva.
-- Početak računa = posljednji trenutak kada je plaćanje (pay_card/pay_cash) riješeno dok je sto bio slobodan; računaju se
-- poslužene porudžbine tog stola poslužene poslije toga (odbijene ne ulaze). Ako plaćanja još nije bilo, računa se posljednjih 24 h.
-- Neposlužene aktivne porudžbine se samo broje (kartica ih najavljuje). security invoker: RLS ograničava na lokal korisnika.
create or replace function public.table_payment_total(p_table_id uuid)
returns table (total_cents bigint, unserved_count integer)
language sql stable security invoker set search_path = '' as $$
  with since as (
    select coalesce(
      (select max(r.resolved_at) from public.service_requests r
        where r.table_id = p_table_id and r.kind in ('pay_card', 'pay_cash') and r.resolved_at is not null
          and not exists (
            select 1 from public.orders o
            where o.table_id = p_table_id and o.created_at <= r.resolved_at
              and coalesce(o.served_at, o.rejected_at, case when o.status in ('served', 'rejected') then o.created_at end) is not distinct from null
          )
          and not exists (
            select 1 from public.orders o
            where o.table_id = p_table_id and o.created_at <= r.resolved_at
              and coalesce(o.served_at, o.rejected_at, case when o.status in ('served', 'rejected') then o.created_at end) > r.resolved_at
          )
          and not exists (
            select 1 from public.service_requests r2
            where r2.table_id = p_table_id and r2.id <> r.id and r2.created_at <= r.resolved_at
              and (r2.resolved_at is null or r2.resolved_at > r.resolved_at)
          )),
      now() - interval '24 hours'
    ) as ts
  )
  select
    coalesce((
      select sum(round(i.price_snapshot * 100)::bigint * i.quantity)
      from public.orders o
      join public.order_items i on i.order_id = o.id
      where o.table_id = p_table_id and o.status = 'served' and o.served_at > (select ts from since)
    ), 0)::bigint,
    (select count(*)::integer from public.orders o
      where o.table_id = p_table_id and o.status in ('pending', 'accepted', 'preparing', 'ready'));
$$;
revoke all on function public.table_payment_total(uuid) from public, anon;
grant execute on function public.table_payment_total(uuid) to authenticated, service_role;
