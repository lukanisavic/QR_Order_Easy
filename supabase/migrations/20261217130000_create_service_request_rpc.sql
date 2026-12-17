-- F049: create_service_request — gost (anon) šalje „Pozovi konobara“ (AS-114) ili
-- „Želim da platim“ karticom/kešom (AS-115). Validira token stola (aktivan sto, lokal trial/active);
-- anon nema direktan pristup tabeli service_requests. Ograničenje ponavljanja (1 min) je F093.
-- Rezultat: {ok:true,id} | {ok:false,error:<ključ>}.
create or replace function public.create_service_request(
  p_table_token text,
  p_device_token text,
  p_kind text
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
  v_id uuid;
begin
  if p_device_token is null or char_length(p_device_token) < 8 or char_length(p_device_token) > 200 then
    return jsonb_build_object('ok', false, 'error', 'invalid_device');
  end if;
  if p_kind is null or p_kind not in ('waiter', 'pay_card', 'pay_cash') then
    return jsonb_build_object('ok', false, 'error', 'invalid_kind');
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
  insert into public.service_requests (venue_id, table_id, device_token, kind)
  values (v_venue_id, v_table_id, p_device_token, p_kind::public.service_request_kind)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke all on function public.create_service_request(text, text, text) from public;
grant execute on function public.create_service_request(text, text, text) to anon, authenticated;
