-- F213 (AS-198, AS-199, AS-200, AS-081): grupa kategorije (Piće/Hrana) i prva grupa menija lokala.
-- Aditivno: stari kod radi i sa novim kolonama (default 'pice', dodatna polja u get_guest_menu ignoriše).
-- Prava: bez novih grant/politika. Kolone nasljeđuju tabelarne grantove (anon nema ništa), a
-- categories_update / venues_update dozvoljavaju izmjenu samo vlasniku svog (živog) lokala i superadminu.

alter table public.categories
  add column menu_group text not null default 'pice'
  constraint categories_menu_group_check check (menu_group in ('pice', 'hrana'));

alter table public.venues
  add column first_menu_group text not null default 'pice'
  constraint venues_first_menu_group_check check (first_menu_group in ('pice', 'hrana'));

-- Jednokratno razvrstavanje postojećih kategorija po nazivu: hrana samo ako naziv jasno kaže hranu i
-- ne pominje piće; sve nejasno ostaje 'pice'.
update public.categories
   set menu_group = 'hrana'
 where lower(name) ~ '(hrana|jela|doru[cč]ak|predjel|supe|supa|[cč]orb|salat|sendvi[cč]|burger|pizz|tjestenin|testenin|pasta|paste|ro[sš]tilj|dezert|desert|kola[cč]|pala[cč]ink)'
   and lower(name) !~ '(pić|pice|napit|vin[ao]|kaf|kav|[cč]aj|sok|piv|kokt|rakij|[zž]estok)';

-- get_guest_menu: isto kao 20261231260000, uz categories[].menu_group i venue_first_menu_group.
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
  v_venue_first_menu_group text;
  v_categories jsonb;
  v_products jsonb;
begin
  select t.id, t.name, t.is_active,
         v.id, v.name, v.status, v.logo_url, v.brand_color, v.first_menu_group
  into v_table_id, v_table_name, v_table_is_active,
       v_venue_id, v_venue_name, v_venue_status, v_venue_logo_url, v_venue_brand_color,
       v_venue_first_menu_group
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
        jsonb_build_object('id', c.id, 'name', c.name, 'position', c.position, 'image_url', c.image_url,
                           'menu_group', c.menu_group)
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
    'venue_first_menu_group', v_venue_first_menu_group,
    'categories', v_categories,
    'products', v_products
  );
end;
$$;
