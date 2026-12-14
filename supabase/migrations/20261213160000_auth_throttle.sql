-- F123 (AS-024/025/032): zajednicko skladiste za ogranicenje pokusaja prijave i registracije.
-- Tabela je u shemi "private" (nije izlozena kroz API); pristup samo preko security definer funkcija
-- koje mogu da pozovu iskljucivo service_role (server). Stari redovi se ciste pri upisu.
create table private.auth_attempts (
  id bigint generated always as identity primary key,
  scope text not null,
  key text not null,
  ip text not null,
  created_at timestamptz not null default now()
);
create index auth_attempts_key_idx on private.auth_attempts (scope, key, created_at);
create index auth_attempts_ip_idx on private.auth_attempts (scope, ip, created_at);
alter table private.auth_attempts enable row level security;
revoke all on private.auth_attempts from public, anon, authenticated;

-- true = blokirano. Tri brojaca u prozoru: (kljuc + ip), sam ip (sire), sam kljuc (najsire; brani od rotacije IP-a).
create or replace function public.auth_throttle_blocked(
  p_scope text, p_key text, p_ip text,
  p_max_pair int, p_max_ip int, p_max_key int, p_window_seconds int
) returns boolean
language sql security definer set search_path = '' stable as $$
  select
    count(*) filter (where key = p_key and ip = p_ip) >= p_max_pair
    or count(*) filter (where ip = p_ip) >= p_max_ip
    or count(*) filter (where key = p_key) >= p_max_key
  from private.auth_attempts
  where scope = p_scope
    and created_at > now() - make_interval(secs => p_window_seconds)
    and (key = p_key or ip = p_ip);
$$;

create or replace function public.auth_throttle_record(p_scope text, p_key text, p_ip text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.auth_attempts (scope, key, ip) values (p_scope, left(p_key, 254), left(p_ip, 64));
  if random() < 0.02 then
    delete from private.auth_attempts where created_at < now() - interval '1 day';
  end if;
end $$;

-- Brise brojac za (kljuc + ip) nakon uspjesne prijave; brojac po samom ip-u ostaje.
create or replace function public.auth_throttle_clear(p_scope text, p_key text, p_ip text)
returns void
language sql security definer set search_path = '' as $$
  delete from private.auth_attempts where scope = p_scope and key = p_key and ip = p_ip;
$$;

revoke all on function public.auth_throttle_blocked(text, text, text, int, int, int, int) from public, anon, authenticated;
revoke all on function public.auth_throttle_record(text, text, text) from public, anon, authenticated;
revoke all on function public.auth_throttle_clear(text, text, text) from public, anon, authenticated;
grant execute on function public.auth_throttle_blocked(text, text, text, int, int, int, int) to service_role;
grant execute on function public.auth_throttle_record(text, text, text) to service_role;
grant execute on function public.auth_throttle_clear(text, text, text) to service_role;
