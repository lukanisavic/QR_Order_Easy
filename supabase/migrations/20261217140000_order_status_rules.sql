-- F050: pravila promjene statusa porudžbine na serveru (AS-131, AS-061, AS-130).
-- Dozvoljeni prelazi: pending -> accepted | rejected; accepted -> preparing -> ready -> served. Nema vraćanja unazad.
-- Okidač važi za svaku izmjenu preko API-ja (auth.uid() nije null), pa i za direktan UPDATE.
-- Vremena i korisnika (accepted_by, served_by) upisuje baza; klijent ih ne može postaviti.

create function private.orders_status_flow() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_reason text;
begin
  -- servisne/migracione sesije (bez korisnika) se ne ograničavaju
  if v_uid is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'pending' or new.reject_reason is not null or new.accepted_by is not null
       or new.served_by is not null or new.accepted_at is not null or new.preparing_at is not null
       or new.ready_at is not null or new.served_at is not null or new.rejected_at is not null then
      raise exception 'Nova porudžbina mora biti na čekanju' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.status = old.status then
    if new.reject_reason is distinct from old.reject_reason
       or new.accepted_by is distinct from old.accepted_by or new.served_by is distinct from old.served_by
       or new.accepted_by_name is distinct from old.accepted_by_name or new.served_by_name is distinct from old.served_by_name
       or new.accepted_at is distinct from old.accepted_at or new.preparing_at is distinct from old.preparing_at
       or new.ready_at is distinct from old.ready_at or new.served_at is distinct from old.served_at
       or new.rejected_at is distinct from old.rejected_at then
      raise exception 'Vrijeme, razlog i zaposleni se upisuju samo promjenom statusa' using errcode = '42501';
    end if;
    return new;
  end if;

  if not (
    (old.status = 'pending' and new.status in ('accepted', 'rejected'))
    or (old.status = 'accepted' and new.status = 'preparing')
    or (old.status = 'preparing' and new.status = 'ready')
    or (old.status = 'ready' and new.status = 'served')
  ) then
    raise exception 'Nedozvoljen prelaz statusa: % -> %', old.status, new.status using errcode = 'P0001';
  end if;

  v_reason := btrim(coalesce(new.reject_reason, ''));
  -- sva polja koja baza vodi sama prvo se vraćaju na staro, pa se upisuje samo ono što prelaz traži
  new.reject_reason := old.reject_reason;
  new.accepted_by := old.accepted_by; new.accepted_by_name := old.accepted_by_name;
  new.served_by := old.served_by; new.served_by_name := old.served_by_name;
  new.accepted_at := old.accepted_at; new.preparing_at := old.preparing_at; new.ready_at := old.ready_at;
  new.served_at := old.served_at; new.rejected_at := old.rejected_at;

  if new.status = 'rejected' then
    if v_reason = '' then
      raise exception 'Razlog odbijanja je obavezan' using errcode = 'P0001';
    end if;
    if char_length(v_reason) > 300 then
      raise exception 'Razlog odbijanja je predug' using errcode = 'P0001';
    end if;
    new.reject_reason := v_reason;
    new.rejected_at := now();
  elsif new.status = 'accepted' then
    new.accepted_at := now(); new.accepted_by := v_uid;
  elsif new.status = 'preparing' then
    new.preparing_at := now();
  elsif new.status = 'ready' then
    new.ready_at := now();
  elsif new.status = 'served' then
    new.served_at := now(); new.served_by := v_uid;
  end if;
  return new;
end $$;

create trigger orders_flow_trg before insert or update on public.orders
  for each row execute function private.orders_status_flow();

-- Jedini put za promjenu statusa iz aplikacije. SECURITY INVOKER: RLS važi, pa tuđi lokal nije vidljiv.
create function public.set_order_status(p_order_id uuid, p_new_status public.order_status, p_reason text default null)
returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_old public.order_status;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  select o.status into v_old from public.orders o where o.id = p_order_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if not (
    (v_old = 'pending' and p_new_status in ('accepted', 'rejected'))
    or (v_old = 'accepted' and p_new_status = 'preparing')
    or (v_old = 'preparing' and p_new_status = 'ready')
    or (v_old = 'ready' and p_new_status = 'served')
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid_transition');
  end if;
  if p_new_status = 'rejected' then
    if v_reason = '' then
      return jsonb_build_object('ok', false, 'error', 'reason_required');
    end if;
    if char_length(v_reason) > 300 then
      return jsonb_build_object('ok', false, 'error', 'reason_too_long');
    end if;
  end if;
  update public.orders
     set status = p_new_status,
         reject_reason = case when p_new_status = 'rejected' then v_reason else null end
   where id = p_order_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  return jsonb_build_object('ok', true, 'status', p_new_status);
end $$;

revoke all on function public.set_order_status(uuid, public.order_status, text) from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status, text) to authenticated;
