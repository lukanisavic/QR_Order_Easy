-- F193: ciscenje redova ogranicenja koje su napravili e2e testovi (kljucevi test-* / test.*), samo za service_role.
create or replace function public.auth_throttle_purge_test()
returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from private.auth_attempts where key ~ '^test[-.]';
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.auth_throttle_purge_test() from public, anon, authenticated;
grant execute on function public.auth_throttle_purge_test() to service_role;
