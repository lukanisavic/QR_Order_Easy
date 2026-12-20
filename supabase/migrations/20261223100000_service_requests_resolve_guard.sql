-- F058: "Riješeno" za pozive konobara i zahtjeve za plaćanje.
-- Zaposleni direktnim pozivom API-ja ne smije: upisati tuđe resolved_by/resolved_by_name, ni vrijeme rješavanja po svom izboru,
-- ni poništiti riješeno, ni mijenjati riješen zahtjev. Pri rješavanju baza sama upisuje vrijeme, ko je riješio i ime
-- (display_name, a ako je prazan username, kao orders_snapshot_staff_names).
create or replace function private.service_requests_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := false;
begin
  if v_uid is null then
    return new; -- servisna sesija
  end if;
  v_admin := coalesce((select private.is_superadmin()), false);
  if not v_admin then
    if new.id is distinct from old.id or new.venue_id is distinct from old.venue_id
       or new.table_id is distinct from old.table_id or new.device_token is distinct from old.device_token
       or new.kind is distinct from old.kind or new.created_at is distinct from old.created_at then
      raise exception 'Nedozvoljena izmjena zahtjeva' using errcode = '42501';
    end if;
    if old.resolved_at is not null then
      -- riješen zahtjev se više ne mijenja (ni poništavanje, ni preuzimanje tuđeg rješavanja)
      if new.resolved_at is distinct from old.resolved_at or new.resolved_by is distinct from old.resolved_by
         or new.resolved_by_name is distinct from old.resolved_by_name then
        raise exception 'Zahtjev je već riješen' using errcode = '42501';
      end if;
      return new;
    end if;
  end if;
  if old.resolved_at is null and new.resolved_at is not null then
    new.resolved_at := now();
    new.resolved_by := v_uid;
    select left(coalesce(nullif(btrim(p.display_name), ''), p.username::text), 80) into new.resolved_by_name
      from public.profiles p where p.id = v_uid;
  elsif old.resolved_at is null and (new.resolved_by is not null or new.resolved_by_name is not null) then
    raise exception 'Nedozvoljena izmjena zahtjeva' using errcode = '42501';
  end if;
  return new;
end $$;
