-- F172 (AS-141): samo za testove i nadzor, pregled rasporeda pg_cron poslova bez pristupa cron šemi iz aplikacije.
-- Samo service_role; ne mijenja nikakve podatke.
create function public.cron_job_schedules() returns table (jobname text, schedule text, active boolean)
language sql stable security definer set search_path = '' as $$
  select j.jobname::text, j.schedule::text, j.active from cron.job j
$$;
revoke all on function public.cron_job_schedules() from public, anon, authenticated;
grant execute on function public.cron_job_schedules() to service_role;
