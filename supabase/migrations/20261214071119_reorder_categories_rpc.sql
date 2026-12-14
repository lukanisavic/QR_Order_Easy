-- F137: atomsko mijenjanje redosljeda kategorija (jedan UPDATE = jedna transakcija).
-- SECURITY INVOKER: RLS pozivaoca ostaje na snazi (vlasnik/superadmin); vraća broj promijenjenih redova.
create or replace function public.reorder_categories(p_venue_id uuid, p_ids uuid[])
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  n integer;
begin
  update public.categories c
     set position = o.ord::integer
    from unnest(p_ids) with ordinality as o(id, ord)
   where c.id = o.id
     and c.venue_id = p_venue_id;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.reorder_categories(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_categories(uuid, uuid[]) to authenticated, service_role;
