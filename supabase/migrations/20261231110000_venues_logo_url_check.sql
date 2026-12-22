-- F171 (AS-156): logo_url smije biti samo null ili javni URL sopstvenog loga u venue-images:
-- http(s)://<host>/storage/v1/object/public/venue-images/<venue_id>/logo/<uuid>.(jpg|png|webp)
-- Sprječava da vlasnik direktnim PostgREST izmjenama upiše proizvoljan URL.
alter table public.venues
  add constraint venues_logo_url_check
  check (
    logo_url is null
    or logo_url ~ ('^https?://[A-Za-z0-9.-]+(:[0-9]+)?/storage/v1/object/public/venue-images/' || id::text || '/logo/[0-9a-f-]{36}\.(jpg|png|webp)$')
  );
