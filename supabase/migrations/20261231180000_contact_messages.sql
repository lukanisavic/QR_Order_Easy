-- F081 (AS-013, AS-014, AS-016): poruke sa kontakt forme na landing stranici.
-- Upis ide ISKLJUCIVO preko servera (service_role, nakon zod provjere, honeypot-a i ogranicenja pokusaja);
-- anon i authenticated nemaju nikakav direktan upis. Citanje: samo superadmin (RLS).
-- Ogranicenja duzine su i u bazi (zadnja linija odbrane od neocekivano velikih unosa).
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  email text check (email is null or (char_length(email) between 3 and 254 and email like '%_@_%')),
  phone text check (phone is null or char_length(phone) between 5 and 30),
  message text not null check (char_length(message) between 5 and 2000),
  created_at timestamptz not null default now(),
  constraint contact_messages_email_or_phone check (email is not null or phone is not null)
);
create index contact_messages_created_at_idx on public.contact_messages (created_at desc);

alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from public, anon, authenticated;
grant select on public.contact_messages to authenticated;
grant select, insert on public.contact_messages to service_role;

create policy contact_messages_select on public.contact_messages for select to authenticated
  using ((select private.is_superadmin()));
