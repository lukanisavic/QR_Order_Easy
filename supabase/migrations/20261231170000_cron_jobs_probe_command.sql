-- F177 (AS-141, AS-160): sonda rasporeda pg_cron poslova vraća i tekst naredbe, pa test može provjeriti
-- šta posao zaista radi i da ne postoji nepoznat posao. Samo service_role; ne mijenja podatke.
drop function public.cron_job_schedules();
create function public.cron_job_schedules() returns table (jobname text, schedule text, active boolean, command text)
language sql stable security definer set search_path = '' as $$
  select j.jobname::text, j.schedule::text, j.active, j.command::text from cron.job j
$$;
revoke all on function public.cron_job_schedules() from public, anon, authenticated;
grant execute on function public.cron_job_schedules() to service_role;
