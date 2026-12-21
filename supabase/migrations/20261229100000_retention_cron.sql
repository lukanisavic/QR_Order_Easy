-- F068 (AS-141): detalji porudžbina i pozivi osoblja stariji od 7 dana se brišu automatski (pg_cron, 02:00 UTC).
-- Dnevna statistika (daily_*) se ne dira: prije brisanja se ubroje završene porudžbine koje još nisu ubrojane,
-- a nad orders ne postoji okidač za brisanje koji bi statistiku umanjio.
create extension if not exists pg_cron with schema pg_catalog;

create function public.delete_old_orders() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_cutoff timestamptz := now() - interval '7 days';
  r record;
  v_orders int;
  v_requests int;
begin
  -- Sigurnosna mreža: završene a neubrojane porudžbine se ubroje prije brisanja (statistika ostaje cijela).
  for r in select id, venue_id, status, created_at, served_at, rejected_at from public.orders
            where created_at < v_cutoff and status in ('served', 'rejected') and stats_counted_at is null loop
    perform private.record_order_stats(r.id, r.venue_id, r.status, r.created_at, r.served_at, r.rejected_at);
    update public.orders set stats_counted_at = now() where id = r.id;
  end loop;

  delete from public.orders where created_at < v_cutoff;   -- order_items odlaze kaskadno
  get diagnostics v_orders = row_count;
  delete from public.service_requests where created_at < v_cutoff;
  get diagnostics v_requests = row_count;
  return jsonb_build_object('orders', v_orders, 'service_requests', v_requests);
end $$;
revoke all on function public.delete_old_orders() from public, anon, authenticated;
grant execute on function public.delete_old_orders() to service_role;

select cron.schedule('delete-old-orders', '0 2 * * *', $$select public.delete_old_orders()$$);
select cron.schedule('purge-cron-history', '30 2 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
