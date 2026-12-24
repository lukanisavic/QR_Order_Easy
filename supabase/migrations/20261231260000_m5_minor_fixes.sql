-- F155 (M5 scrutiny FU-8, FU-15, FU-A): sitne popravke M5.
-- 1) private.trim_note: isti trim napomena kao u aplikaciji (razmaci, tab, novi red, NBSP, znakovi nulte širine).
-- 2) private.has_visible_char: razlog odbijanja mora imati bar jedan vidljiv znak (AS-130).
-- 3) get_device_orders zadržava porudžbine obrisanih stolova (naziv iz snimka orders.table_name).
-- 4) get_guest_menu: proizvodi position, created_at, id (isti redosljed kao vlasnički panel).
-- 5) submit_order: napomene se skraćuju sa private.trim_note (dužina u tačkama koda poslije istog trim-a kao u aplikaciji).

create or replace function private.trim_note(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(p, '^[[:space:]\u00a0\u1680\u2000-\u200d\u2028\u2029\u202f\u205f\u2060\u3000\ufeff]+|[[:space:]\u00a0\u1680\u2000-\u200d\u2028\u2029\u202f\u205f\u2060\u3000\ufeff]+$', '', 'g')
$$;

create or replace function private.has_visible_char(p text) returns boolean
language sql immutable set search_path = '' as $$
  select regexp_replace(coalesce(p, ''), '[[:space:][:cntrl:]\u00a0\u00ad\u034f\u061c\u115f\u1160\u1680\u17b4\u17b5\u180b-\u180f\u2000-\u200f\u2028-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0]', '', 'g') <> ''
$$;


create or replace function public.get_device_orders(
  p_table_token text,
  p_device_token text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_venue_id uuid;
  v_result jsonb;
begin
  if p_device_token is null or char_length(p_device_token) < 8 or char_length(p_device_token) > 200 then
    return '[]'::jsonb;
  end if;
  select t.venue_id into v_venue_id from public.tables t where t.token = p_table_token;
  if not found then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(o_json order by created_at desc), '[]'::jsonb) into v_result
  from (
    select o.created_at,
      jsonb_build_object(
        'id', o.id,
        'daily_number', o.daily_number,
        'status', o.status,
        'note', o.note,
        'reject_reason', o.reject_reason,
        'created_at', o.created_at,
        'table_name', coalesce(t.name, o.table_name),
        'items', coalesce((
          select jsonb_agg(jsonb_build_object(
            'name', i.name_snapshot, 'price', i.price_snapshot, 'quantity', i.quantity, 'note', i.note
          ) order by i.created_at, i.id)
          from public.order_items i where i.order_id = o.id
        ), '[]'::jsonb)
      ) as o_json
    from public.orders o
    left join public.tables t on t.id = o.table_id and t.venue_id = o.venue_id
    where o.venue_id = v_venue_id
      and o.device_token = p_device_token
      and o.created_at > now() - interval '4 hours'
    order by o.created_at desc
    limit 50
  ) s;
  return v_result;
end;
$$;


create or replace function public.get_guest_menu(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_table_id uuid;
  v_table_name text;
  v_table_is_active boolean;
  v_venue_id uuid;
  v_venue_name text;
  v_venue_status public.venue_status;
  v_venue_logo_url text;
  v_venue_brand_color text;
  v_categories jsonb;
  v_products jsonb;
begin
  select t.id, t.name, t.is_active,
         v.id, v.name, v.status, v.logo_url, v.brand_color
  into v_table_id, v_table_name, v_table_is_active,
       v_venue_id, v_venue_name, v_venue_status, v_venue_logo_url, v_venue_brand_color
  from public.tables t
  join public.venues v on v.id = t.venue_id
  where t.token = p_token;

  if not found then
    return null;
  end if;

  -- Menu items only for active table in live venue (trial or active)
  if v_table_is_active and v_venue_status in ('trial', 'active') then
    select coalesce(
      jsonb_agg(
        jsonb_build_object('id', c.id, 'name', c.name, 'position', c.position, 'image_url', c.image_url)
        order by c.position, c.created_at, c.id
      ),
      '[]'::jsonb
    )
    into v_categories
    from public.categories c
    where c.venue_id = v_venue_id
      and exists (
        select 1 from public.products p
        where p.category_id = c.id and p.venue_id = v_venue_id and p.is_hidden = false
      );

    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'category_id', p.category_id,
          'name', p.name,
          'description', p.description,
          'price', p.price::float8,
          'is_unavailable', p.is_unavailable,
          'position', p.position
        )
        order by p.position, p.created_at, p.id
      ),
      '[]'::jsonb
    )
    into v_products
    from public.products p
    where p.venue_id = v_venue_id and p.is_hidden = false;
  else
    v_categories := '[]'::jsonb;
    v_products := '[]'::jsonb;
  end if;

  return jsonb_build_object(
    'table_id', v_table_id,
    'table_name', v_table_name,
    'table_is_active', v_table_is_active,
    'venue_id', v_venue_id,
    'venue_name', v_venue_name,
    'venue_status', v_venue_status::text,
    'venue_logo_url', v_venue_logo_url,
    'venue_brand_color', v_venue_brand_color,
    'categories', v_categories,
    'products', v_products
  );
end;
$$;


create or replace function public.submit_order(
  p_table_token text, p_device_token text, p_items jsonb, p_note text default null,
  p_idempotency_key text default null, p_expected_prices jsonb default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_table_id uuid;
  v_venue_id uuid;
  v_table_active boolean;
  v_status public.venue_status;
  v_len integer;
  v_item jsonb;
  v_pid text;
  v_qty numeric;
  v_inote text;
  v_prod record;
  v_order_id uuid;
  v_daily integer;
  v_ids uuid[] := '{}';
  v_changes jsonb := '[]'::jsonb;
  v_exp text;
  v_inserted integer;
begin
  if p_device_token is null or char_length(p_device_token) < 8 or char_length(p_device_token) > 200 then
    return jsonb_build_object('ok', false, 'error', 'invalid_device');
  end if;
  if p_note is not null and char_length(private.trim_note(p_note)) > 200 then
    return jsonb_build_object('ok', false, 'error', 'note_too_long');
  end if;
  if p_idempotency_key is not null and (char_length(p_idempotency_key) < 8 or char_length(p_idempotency_key) > 100) then
    return jsonb_build_object('ok', false, 'error', 'invalid_items');
  end if;
  if p_expected_prices is not null and jsonb_typeof(p_expected_prices) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'invalid_items');
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'invalid_items');
  end if;
  v_len := jsonb_array_length(p_items);
  if v_len = 0 then
    return jsonb_build_object('ok', false, 'error', 'empty_cart');
  end if;
  if v_len > 50 then
    return jsonb_build_object('ok', false, 'error', 'too_many_items');
  end if;

  select t.id, t.venue_id, t.is_active, v.status
    into v_table_id, v_venue_id, v_table_active, v_status
    from public.tables t join public.venues v on v.id = t.venue_id
   where t.token = p_table_token;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'table_not_found');
  end if;

  -- Idempotencija: isti zahtjev (sto + uređaj + ključ) vraća istu porudžbinu; istovremeni se serijalizuju.
  if p_idempotency_key is not null then
    perform pg_advisory_xact_lock(hashtextextended(v_table_id::text || '|' || p_device_token || '|' || p_idempotency_key, 0));
    select o.id, o.daily_number into v_order_id, v_daily
      from public.orders o
     where o.table_id = v_table_id and o.device_token = p_device_token and o.idempotency_key = p_idempotency_key;
    if found then
      return jsonb_build_object('ok', true, 'id', v_order_id, 'daily_number', v_daily);
    end if;
  end if;

  if not v_table_active then
    return jsonb_build_object('ok', false, 'error', 'table_inactive');
  end if;
  if v_status not in ('trial', 'active') then
    return jsonb_build_object('ok', false, 'error', 'venue_disabled');
  end if;

  -- Validacija oblika svih stavki prije upisa
  for v_item in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) <> 'object' then
      return jsonb_build_object('ok', false, 'error', 'invalid_items');
    end if;
    v_pid := v_item ->> 'product_id';
    if v_pid is null or v_pid !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return jsonb_build_object('ok', false, 'error', 'invalid_items');
    end if;
    if jsonb_typeof(v_item -> 'quantity') is distinct from 'number' then
      return jsonb_build_object('ok', false, 'error', 'invalid_items');
    end if;
    v_qty := (v_item ->> 'quantity')::numeric;
    if v_qty <> trunc(v_qty) or v_qty < 1 or v_qty > 20 then
      return jsonb_build_object('ok', false, 'error', 'invalid_quantity');
    end if;
    v_inote := v_item ->> 'note';
    if v_inote is not null and char_length(private.trim_note(v_inote)) > 200 then
      return jsonb_build_object('ok', false, 'error', 'note_too_long');
    end if;
    v_ids := v_ids || v_pid::uuid;
  end loop;

  -- Isti proizvod u više redova: zbir količina ne smije preći 20 (grupisanje po uuid, ne po tekstu).
  if exists (
    select 1 from jsonb_array_elements(p_items) i
     group by (i.value ->> 'product_id')::uuid
    having sum((i.value ->> 'quantity')::numeric) > 20
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid_quantity');
  end if;

  -- Zaključaj redove proizvoda (stabilan redoslijed) da ih brisanje ne ukloni usred slanja.
  perform 1 from public.products p
   where p.id = any(v_ids) and p.venue_id = v_venue_id
   order by p.id
     for share;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_pid := v_item ->> 'product_id';
    select p.name, p.price, p.is_hidden, p.is_unavailable into v_prod
      from public.products p where p.id = v_pid::uuid and p.venue_id = v_venue_id;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'product_unavailable', 'product_id', v_pid, 'product_name', null);
    end if;
    if v_prod.is_hidden or v_prod.is_unavailable then
      return jsonb_build_object('ok', false, 'error', 'product_unavailable', 'product_id', v_pid, 'product_name', v_prod.name);
    end if;
    if p_expected_prices is not null then
      v_exp := p_expected_prices ->> lower(v_pid);
      if v_exp is null then v_exp := p_expected_prices ->> v_pid; end if;
      if v_exp is not null and v_exp ~ '^[0-9]+(\.[0-9]+)?$' and v_exp::numeric <> v_prod.price
         and not exists (select 1 from jsonb_array_elements(v_changes) c where c ->> 'product_id' = v_pid) then
        v_changes := v_changes || jsonb_build_object('product_id', v_pid, 'name', v_prod.name, 'price', v_prod.price);
      end if;
    end if;
  end loop;

  if jsonb_array_length(v_changes) > 0 then
    return jsonb_build_object('ok', false, 'error', 'price_changed', 'changes', v_changes);
  end if;

  insert into public.orders (venue_id, table_id, device_token, note, idempotency_key)
  values (v_venue_id, v_table_id, p_device_token, nullif(private.trim_note(p_note), ''), p_idempotency_key)
  returning id, daily_number into v_order_id, v_daily;

  insert into public.order_items (order_id, product_id, name_snapshot, price_snapshot, quantity, note)
  select v_order_id, p.id, p.name, p.price, (i.value ->> 'quantity')::integer,
         nullif(private.trim_note(i.value ->> 'note'), '')
    from jsonb_array_elements(p_items) with ordinality as i(value, ord)
    join public.products p on p.id = (i.value ->> 'product_id')::uuid and p.venue_id = v_venue_id
   order by i.ord;
  get diagnostics v_inserted = row_count;
  if v_inserted <> v_len then
    raise exception 'order_items_mismatch';
  end if;

  return jsonb_build_object('ok', true, 'id', v_order_id, 'daily_number', v_daily);
end;
$$;


create or replace function private.orders_status_flow() returns trigger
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
       or new.served_by is not null or new.accepted_by_name is not null or new.served_by_name is not null or new.accepted_at is not null or new.preparing_at is not null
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

  v_reason := regexp_replace(coalesce(new.reject_reason, ''), '^[[:space:]\u00a0\u1680\u2000-\u200d\u2028\u2029\u202f\u205f\u2060\u3000\ufeff]+|[[:space:]\u00a0\u1680\u2000-\u200d\u2028\u2029\u202f\u205f\u2060\u3000\ufeff]+$', '', 'g');
  -- sva polja koja baza vodi sama prvo se vraćaju na staro, pa se upisuje samo ono što prelaz traži
  new.reject_reason := old.reject_reason;
  new.accepted_by := old.accepted_by; new.accepted_by_name := old.accepted_by_name;
  new.served_by := old.served_by; new.served_by_name := old.served_by_name;
  new.accepted_at := old.accepted_at; new.preparing_at := old.preparing_at; new.ready_at := old.ready_at;
  new.served_at := old.served_at; new.rejected_at := old.rejected_at;

  if new.status = 'rejected' then
    if not private.has_visible_char(v_reason) then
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

create or replace function public.set_order_status(p_order_id uuid, p_new_status public.order_status, p_reason text default null)
returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_old public.order_status;
  v_reason text := regexp_replace(coalesce(p_reason, ''), '^[[:space:]\u00a0\u1680\u2000-\u200d\u2028\u2029\u202f\u205f\u2060\u3000\ufeff]+|[[:space:]\u00a0\u1680\u2000-\u200d\u2028\u2029\u202f\u205f\u2060\u3000\ufeff]+$', '', 'g');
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
    if not private.has_visible_char(v_reason) then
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

