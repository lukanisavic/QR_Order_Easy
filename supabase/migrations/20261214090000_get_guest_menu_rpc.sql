-- F040: get_guest_menu — гостов (anon) RPC za čitanje menija po tokenu stola.
-- SECURITY DEFINER sa search_path = '' sprječava privilege escalation.
-- Pristup: grant execute on anon — gost bez naloga smije pozvati.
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
        order by c.position, c.name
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
        order by p.position, p.name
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

-- allow anon (unauthenticated guest) to call this function
grant execute on function public.get_guest_menu(text) to anon;
