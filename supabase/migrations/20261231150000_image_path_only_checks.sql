-- F174 (AS-156, AS-067, AS-068): venues.logo_url i categories.image_url čuvaju samo putanju u Storage-u, ne URL.
-- Zamjenjuje URL-obrasce iz F171/F173 (koji su dozvoljavali bilo koji host) putanja-obrascima:
--   venues.logo_url:       <venue_id>/logo/<uuid>.(jpg|png|webp)
--   categories.image_url:  <venue_id>/categories/<category_id>-<uuid>.(jpg|png|webp) ili /galerija/<ključ>.webp
-- Javni URL gradi aplikacija iz NEXT_PUBLIC_SUPABASE_URL; baza ne zna host pa nema razlike po okruženju.
alter table public.venues drop constraint if exists venues_logo_url_check;
alter table public.categories drop constraint if exists categories_image_url_check;

-- Postojeći redovi (ako ih ima): URL -> putanja (nikad brisanje podataka).
update public.venues
  set logo_url = regexp_replace(logo_url, '^https?://[^/]+/storage/v1/object/public/venue-images/', '')
  where logo_url ~ '^https?://[^/]+/storage/v1/object/public/venue-images/';
update public.categories
  set image_url = regexp_replace(image_url, '^https?://[^/]+/storage/v1/object/public/venue-images/', '')
  where image_url ~ '^https?://[^/]+/storage/v1/object/public/venue-images/';

alter table public.venues
  add constraint venues_logo_url_check
  check (
    logo_url is null
    or logo_url ~ ('^' || id::text || '/logo/[0-9a-f-]{36}\.(jpg|png|webp)$')
  );

alter table public.categories
  add constraint categories_image_url_check
  check (
    image_url is null
    or image_url ~ ('^' || venue_id::text || '/categories/' || id::text || '-[0-9a-f-]{36}\.(jpg|png|webp)$')
    or image_url ~ '^/galerija/(kafa|sokovi|pivo|kokteli|dorucak|sendvici|pice|salate|deserti|glavna-jela|supe|rostilj|tjestenina|burgeri|vino|caj)\.webp$'
  );
