-- F105 (AS-189): kontakt forma ima i polje "naziv lokala". Kolona je nullable samo zato sto postojece poruke
-- (prije ove izmjene) nemaju naziv; server za nove poruke uvijek upisuje naziv (zod, 2-100 znakova).
-- RLS i grantovi ostaju isti (anon nista; superadmin select/update read_at/delete; service_role insert/delete).
alter table public.contact_messages
  add column venue_name text check (venue_name is null or char_length(venue_name) between 2 and 100);
