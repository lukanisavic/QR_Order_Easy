-- F133: opozvana sesija prestaje da važi i za vec izdat access token (JWT) na nivou podataka.
-- Dosad je JWT vazio do isteka (oko 1h) iako je sesija obrisana (admin reset lozinke). Sada svaka tabela ima
-- RESTRICTIVE politiku koja trazi da session_id iz tokena i dalje postoji u auth.sessions.
-- Vrijedi samo za ulogu "authenticated" (gost je anon, service_role zaobilazi RLS).
create or replace function private.session_alive() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.sessions s where s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid)
$$;
revoke all on function private.session_alive() from public, anon;
grant execute on function private.session_alive() to authenticated, service_role;

do $$
declare t text;
begin
  foreach t in array array['categories','contact_messages','daily_product_stats','daily_venue_stats','order_items','orders','products','profiles','service_requests','tables','venues']
  loop
    execute format('create policy session_alive on public.%I as restrictive for all to authenticated using ((select private.session_alive())) with check ((select private.session_alive()))', t);
  end loop;
end $$;
