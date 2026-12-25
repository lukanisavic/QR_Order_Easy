-- F200 (M9 scrutiny FU-7, AS-182): the active-orders delete guard raises its own SQLSTATE (QR182) instead of the
-- generic plpgsql P0001. Body, SECURITY DEFINER, search_path and grants are unchanged (create or replace keeps them).
create or replace function public.tables_before_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and not (select private.is_superadmin())
     and exists (select 1 from public.orders where table_id = old.id and venue_id = old.venue_id and status not in ('served', 'rejected')) then
    raise exception 'Sto ima aktivne porudžbine' using errcode = 'QR182';
  end if;
  update public.orders set table_name = left(old.name, 80) where table_id = old.id and venue_id = old.venue_id;
  return old;
end $$;

-- submit_order is not changed; its replay behaviour is recorded on the function.
comment on function public.submit_order(text, text, jsonb, text, text, jsonb) is
  'Replay: the idempotency lookup (table + device + key) runs before the table_inactive / venue_disabled checks, so retrying an already accepted submit returns the same order even after the table or venue was switched off. A new key is refused; nothing new is written.';
