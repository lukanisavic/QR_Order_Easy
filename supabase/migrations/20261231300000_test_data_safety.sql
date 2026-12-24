-- F195 (M9 FU-2 + FU-1): uze ciscenje redova ogranicenja i atomsko brisanje lokala za skriptu za ciscenje.

-- FU-2: brise samo redove cije ime lici na test adresu (test-...@example.invalid, test.....@example.invalid ili interna
-- test adresa zaposlenog), mladje od 1 dana. Pravi unos (npr. test.ana@gmail.com) se NE dira.
create or replace function public.auth_throttle_purge_test()
returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from private.auth_attempts
  where key ~ '^test[-.][^@]*@(example\.invalid|staff\.qr-order-easy\.invalid)$'
    and created_at > now() - interval '1 day';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.auth_throttle_purge_test() from public, anon, authenticated;
grant execute on function public.auth_throttle_purge_test() to service_role;

-- FU-1: brisanje jednog lokala u jednoj transakciji (greska na bilo kom koraku vraca sve nazad).
-- Demo lokal se nikad ne brise. Samo service_role.
create or replace function public.cleanup_delete_venue(p_venue_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  select name into v_name from public.venues where id = p_venue_id;
  if not found then
    raise exception 'venue_not_found' using errcode = 'P0002';
  end if;
  if v_name ~* 'caffe bar demo' then
    raise exception 'venue_protected' using errcode = '42501';
  end if;
  delete from public.order_items where order_id in (select id from public.orders where venue_id = p_venue_id);
  delete from public.orders where venue_id = p_venue_id;
  delete from public.service_requests where venue_id = p_venue_id;
  delete from public.daily_venue_stats where venue_id = p_venue_id;
  delete from public.daily_product_stats where venue_id = p_venue_id;
  delete from public.products where venue_id = p_venue_id;
  delete from public.tables where venue_id = p_venue_id;
  delete from public.categories where venue_id = p_venue_id;
  delete from public.venues where id = p_venue_id;
end;
$$;
revoke all on function public.cleanup_delete_venue(uuid) from public, anon, authenticated;
grant execute on function public.cleanup_delete_venue(uuid) to service_role;
