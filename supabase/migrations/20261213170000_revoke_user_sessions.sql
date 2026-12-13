-- Odjava korisnika sa svih uredjaja (admin reset lozinke). Brisanje sesije kaskadno brise i refresh tokene.
create or replace function public.revoke_user_sessions(p_user_id uuid)
returns void
language sql security definer set search_path = '' as $$
  delete from auth.sessions where user_id = p_user_id;
$$;

revoke all on function public.revoke_user_sessions(uuid) from public, anon, authenticated;
grant execute on function public.revoke_user_sessions(uuid) to service_role;
