-- F151: submit_order robustnost.
--  * redovi proizvoda se zaključavaju (FOR SHARE) tokom provjere; broj upisanih stavki se poredi i prekida;
--  * ključ idempotencije po pokušaju slanja (isti sto + uređaj + ključ => ista porudžbina);
--  * količine istog proizvoda u više redova se sabiraju pri provjeri limita 20;
--  * klijent šalje očekivane cijene; ako se razlikuju, ništa se ne upisuje (price_changed).
-- Nema ograničenja broja porudžbina (discovery R1-29).
alter table public.orders add column if not exists idempotency_key text
  check (idempotency_key is null or char_length(idempotency_key) between 8 and 100);

create unique index if not exists orders_idempotency_uniq
  on public.orders (table_id, device_token, idempotency_key)
  where idempotency_key is not null;

-- Stara 4-parametarska verzija se uklanja da poziv ne bude dvosmislen; nova ima default-e.
drop function if exists public.submit_order(text, text, jsonb, text);

create or replace function public.submit_order(
  p_table_token text,
  p_device_token text,
  p_items jsonb,
  p_note text default null,
  p_idempotency_key text default null,
  p_expected_prices jsonb default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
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
  if p_note is not null and char_length(p_note) > 200 then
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
    if v_inote is not null and char_length(v_inote) > 200 then
      return jsonb_build_object('ok', false, 'error', 'note_too_long');
    end if;
    v_ids := v_ids || v_pid::uuid;
  end loop;

  -- Isti proizvod u više redova: zbir količina ne smije preći 20.
  if exists (
    select 1 from jsonb_array_elements(p_items) i
     group by i.value ->> 'product_id'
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
  values (v_venue_id, v_table_id, p_device_token, nullif(btrim(p_note), ''), p_idempotency_key)
  returning id, daily_number into v_order_id, v_daily;

  insert into public.order_items (order_id, product_id, name_snapshot, price_snapshot, quantity, note)
  select v_order_id, p.id, p.name, p.price, (i.value ->> 'quantity')::integer,
         nullif(btrim(i.value ->> 'note'), '')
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

revoke all on function public.submit_order(text, text, jsonb, text, text, jsonb) from public;
grant execute on function public.submit_order(text, text, jsonb, text, text, jsonb) to anon, authenticated;
