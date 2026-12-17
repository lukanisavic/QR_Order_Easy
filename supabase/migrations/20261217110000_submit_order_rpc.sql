-- F046: submit_order — gostov (anon) RPC za slanje porudžbine.
-- Prima samo id proizvoda, količine i napomene; naziv i cijenu uzima iz baze (AS-121),
-- kopira ih u stavke (AS-077, AS-078). Odbija praznu korpu (AS-108), nedostupan proizvod (AS-120),
-- neaktivan sto (AS-092) i lokal koji nije trial/active.
-- Rezultat: {ok:true,id,daily_number} | {ok:false,error:<ključ>[,product_name]}.
create or replace function public.submit_order(
  p_table_token text,
  p_device_token text,
  p_items jsonb,
  p_note text default null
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
begin
  if p_device_token is null or char_length(p_device_token) < 8 or char_length(p_device_token) > 200 then
    return jsonb_build_object('ok', false, 'error', 'invalid_device');
  end if;
  if p_note is not null and char_length(p_note) > 200 then
    return jsonb_build_object('ok', false, 'error', 'note_too_long');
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
  if not v_table_active then
    return jsonb_build_object('ok', false, 'error', 'table_inactive');
  end if;
  if v_status not in ('trial', 'active') then
    return jsonb_build_object('ok', false, 'error', 'venue_disabled');
  end if;

  -- Validacija svih stavki prije upisa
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

    select p.name, p.is_hidden, p.is_unavailable into v_prod
      from public.products p where p.id = v_pid::uuid and p.venue_id = v_venue_id;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'product_unavailable', 'product_name', null);
    end if;
    if v_prod.is_hidden or v_prod.is_unavailable then
      return jsonb_build_object('ok', false, 'error', 'product_unavailable', 'product_name', v_prod.name);
    end if;
  end loop;

  insert into public.orders (venue_id, table_id, device_token, note)
  values (v_venue_id, v_table_id, p_device_token, nullif(btrim(p_note), ''))
  returning id, daily_number into v_order_id, v_daily;

  insert into public.order_items (order_id, product_id, name_snapshot, price_snapshot, quantity, note)
  select v_order_id, p.id, p.name, p.price, (i.value ->> 'quantity')::integer,
         nullif(btrim(i.value ->> 'note'), '')
    from jsonb_array_elements(p_items) with ordinality as i(value, ord)
    join public.products p on p.id = (i.value ->> 'product_id')::uuid and p.venue_id = v_venue_id
   order by i.ord;

  return jsonb_build_object('ok', true, 'id', v_order_id, 'daily_number', v_daily);
end;
$$;

revoke all on function public.submit_order(text, text, jsonb, text) from public;
grant execute on function public.submit_order(text, text, jsonb, text) to anon, authenticated;
