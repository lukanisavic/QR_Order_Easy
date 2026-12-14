-- F141: reorder_categories sam provjerava ulaz (SECURITY INVOKER, RLS vazi).
-- Zakljucava redove lokala, odbija praznu/djelimicnu listu, duplikate, id-jeve drugog lokala; RAISE kad se broj redova ne poklapa.
create or replace function public.reorder_categories(p_venue_id uuid, p_ids uuid[])
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  n integer;
  total integer;
  locked integer;
  distinct_n integer;
  inside_n integer;
begin
  if p_ids is null or coalesce(array_length(p_ids, 1), 0) = 0 then
    raise exception 'reorder_categories: empty list' using errcode = '22023';
  end if;
  total := array_length(p_ids, 1);

  select count(distinct x), count(*) filter (where x is null)
    into distinct_n, inside_n from unnest(p_ids) as x;
  if inside_n > 0 or distinct_n <> total then
    raise exception 'reorder_categories: duplicate or null ids' using errcode = '22023';
  end if;

  -- zakljucaj sve redove lokala (RLS pozivaoca vazi)
  select count(*) into locked from (
    select 1 from public.categories where venue_id = p_venue_id for update
  ) l;
  if locked <> total then
    raise exception 'reorder_categories: list does not cover all venue categories' using errcode = '22023';
  end if;

  select count(*) into inside_n
    from public.categories c where c.venue_id = p_venue_id and c.id = any(p_ids);
  if inside_n <> total then
    raise exception 'reorder_categories: foreign category id' using errcode = '22023';
  end if;

  update public.categories c
     set position = o.ord::integer
    from unnest(p_ids) with ordinality as o(id, ord)
   where c.id = o.id
     and c.venue_id = p_venue_id;
  get diagnostics n = row_count;
  if n <> total then
    raise exception 'reorder_categories: row count mismatch' using errcode = 'P0001';
  end if;
  return n;
end;
$$;

revoke all on function public.reorder_categories(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_categories(uuid, uuid[]) to authenticated, service_role;
