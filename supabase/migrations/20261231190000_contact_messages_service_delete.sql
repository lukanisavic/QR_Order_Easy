-- F180 (AS-016): service_role mora moci brisati TEST poruke kontakt forme (afterAll i globalni teardown).
-- anon/authenticated i dalje nemaju delete/update; brisanje iz panela superadmina nije dio ovoga.
grant delete on public.contact_messages to service_role;
