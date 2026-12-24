-- F126 (AS-024/032): atomsko ogranicenje pokusaja. Provjera i upis su jedan korak pod advisory lockom
-- (po ip-u i po kljucu), pa paralelni zahtjevi ne mogu preci limit. Brojac po kljucu (nalogu) blokira samo ip-ove
-- koji su vec pokusavali isti kljuc; "cist" ip zrtve nije blokiran tudjim pokusajima.
create index if not exists auth_attempts_created_idx on private.auth_attempts (created_at);

-- true = blokirano (pokusaj se NE upisuje); false = dozvoljeno i upisano.
create or replace function public.auth_throttle_hit(
  p_scope text, p_key text, p_ip text,
  p_max_pair int, p_max_ip int, p_max_key int, p_window_seconds int
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_key text := left(p_key, 254);
  v_ip text := left(p_ip, 64);
  l1 bigint := hashtextextended('ip:' || p_scope || ':' || left(p_ip, 64), 0);
  l2 bigint := hashtextextended('key:' || p_scope || ':' || left(p_key, 254), 0);
  v_pair int;
  v_ipc int;
  v_keyc int;
begin
  -- Uvijek isti redoslijed zakljucavanja (sprecava deadlock).
  perform pg_advisory_xact_lock(least(l1, l2));
  if l1 <> l2 then perform pg_advisory_xact_lock(greatest(l1, l2)); end if;

  select count(*) filter (where key = v_key and ip = v_ip),
         count(*) filter (where ip = v_ip),
         count(*) filter (where key = v_key)
    into v_pair, v_ipc, v_keyc
  from private.auth_attempts
  where scope = p_scope
    and created_at > now() - make_interval(secs => p_window_seconds)
    and (key = v_key or ip = v_ip);

  if v_pair >= p_max_pair or v_ipc >= p_max_ip or (v_keyc >= p_max_key and v_pair >= 1) then
    return true;
  end if;

  insert into private.auth_attempts (scope, key, ip) values (p_scope, v_key, v_ip);
  if random() < 0.02 then
    delete from private.auth_attempts where created_at < now() - interval '1 day';
  end if;
  return false;
end $$;

-- Ista pravila za samostalnu provjeru (kontakt forma): kljuc blokira samo ip-ove koji su vec probali taj kljuc.
create or replace function public.auth_throttle_blocked(
  p_scope text, p_key text, p_ip text,
  p_max_pair int, p_max_ip int, p_max_key int, p_window_seconds int
) returns boolean
language sql security definer set search_path = '' stable as $$
  select coalesce(
    count(*) filter (where key = p_key and ip = p_ip) >= p_max_pair
    or count(*) filter (where ip = p_ip) >= p_max_ip
    or (count(*) filter (where key = p_key) >= p_max_key and count(*) filter (where key = p_key and ip = p_ip) >= 1),
    false)
  from private.auth_attempts
  where scope = p_scope
    and created_at > now() - make_interval(secs => p_window_seconds)
    and (key = p_key or ip = p_ip);
$$;

revoke all on function public.auth_throttle_hit(text, text, text, int, int, int, int) from public, anon, authenticated;
grant execute on function public.auth_throttle_hit(text, text, text, int, int, int, int) to service_role;
