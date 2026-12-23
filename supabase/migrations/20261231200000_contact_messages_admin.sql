-- F084 (AS-055): superadmin vidi listu kontakt poruka, oznacava ih procitanim i brise ih.
-- Samo superadmin (RLS); anon, vlasnici i zaposleni nemaju ni update ni delete. Update je ogranicen na kolonu read_at.
alter table public.contact_messages add column read_at timestamptz;

grant update (read_at) on public.contact_messages to authenticated;
grant delete on public.contact_messages to authenticated;

create policy contact_messages_update on public.contact_messages for update to authenticated
  using ((select private.is_superadmin()))
  with check ((select private.is_superadmin()));
create policy contact_messages_delete on public.contact_messages for delete to authenticated
  using ((select private.is_superadmin()));
