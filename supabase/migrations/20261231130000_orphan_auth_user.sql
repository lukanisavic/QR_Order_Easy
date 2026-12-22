-- F172 (AS-144): nalog zaposlenog bez profila ("siroče" ako su i upis profila i brisanje naloga pali) ne smije trajno
-- zauzeti ime. Vraća ID takvog naloga (stariji od minuta, da se ne dira nalog koji se upravo dodaje).
-- Samo za interne adrese zaposlenih; samo service_role.
create function public.orphan_auth_user_id(p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u
   where lower(u.email) = lower(p_email)
     and lower(u.email) like '%@staff.qr-order-easy.invalid'
     and u.created_at < now() - interval '1 minute'
     and not exists (select 1 from public.profiles p where p.id = u.id)
   limit 1
$$;
revoke all on function public.orphan_auth_user_id(text) from public, anon, authenticated;
grant execute on function public.orphan_auth_user_id(text) to service_role;
