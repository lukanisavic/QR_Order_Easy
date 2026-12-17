-- F047: get_device_orders — gost (anon) vidi samo porudžbine svog uređaja u lokalu stola,
-- iz posljednja 4 sata (AS-113). Nema anon SELECT politike na orders, pa direktno čitanje
-- tuđih porudžbina nije moguće (AS-060); funkcija je jedini put i filtrira po device_token.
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
        'table_name', t.name,
        'items', coalesce((
          select jsonb_agg(jsonb_build_object(
            'name', i.name_snapshot, 'price', i.price_snapshot, 'quantity', i.quantity, 'note', i.note
          ) order by i.created_at, i.id)
          from public.order_items i where i.order_id = o.id
        ), '[]'::jsonb)
      ) as o_json
    from public.orders o
    join public.tables t on t.id = o.table_id
    where o.venue_id = v_venue_id
      and o.device_token = p_device_token
      and o.created_at > now() - interval '4 hours'
    order by o.created_at desc
    limit 50
  ) s;
  return v_result;
end;
$$;

revoke all on function public.get_device_orders(text, text) from public;
grant execute on function public.get_device_orders(text, text) to anon, authenticated;
