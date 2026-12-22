-- F173 (AS-067, AS-068, AS-156): categories.image_url smije biti samo null, slika iz ugrađene galerije
-- ili javni URL slike te kategorije u folderu istog lokala u venue-images:
-- http(s)://<host>/storage/v1/object/public/venue-images/<venue_id>/categories/<category_id>-<uuid>.(jpg|png|webp)
-- Sprječava da vlasnik direktnim PostgREST izmjenama upiše proizvoljan URL.
alter table public.categories
  add constraint categories_image_url_check
  check (
    image_url is null
    or image_url ~ ('^https?://[A-Za-z0-9.-]+(:[0-9]+)?/storage/v1/object/public/venue-images/' || venue_id::text || '/categories/' || id::text || '-[0-9a-f-]{36}\.(jpg|png|webp)$')
    or image_url ~ '^/galerija/(kafa|sokovi|pivo|kokteli|dorucak|sendvici|pice|salate|deserti|glavna-jela|supe|rostilj|tjestenina|burgeri|vino|caj)\.webp$'
  );
