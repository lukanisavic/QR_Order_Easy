-- F030: bucket za slike lokala (kategorije, kasnije proizvodi/logo). Javno čitanje (slike vidi gost),
-- upis samo vlasnik u folder svog lokala ("<venue_id>/...") i superadmin. Limit 5 MB, samo JPG/PNG/WebP.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('venue-images', 'venue-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy venue_images_select on storage.objects for select to authenticated
  using (bucket_id = 'venue-images' and (
    (select private.is_superadmin())
    or ((storage.foldername(name))[1] = (select private.app_venue_id())::text and (select private.app_role()) = 'owner')));
create policy venue_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'venue-images' and (
    (select private.is_superadmin())
    or ((storage.foldername(name))[1] = (select private.app_venue_id())::text and (select private.app_role()) = 'owner')));
create policy venue_images_update on storage.objects for update to authenticated
  using (bucket_id = 'venue-images' and (
    (select private.is_superadmin())
    or ((storage.foldername(name))[1] = (select private.app_venue_id())::text and (select private.app_role()) = 'owner')))
  with check (bucket_id = 'venue-images' and (
    (select private.is_superadmin())
    or ((storage.foldername(name))[1] = (select private.app_venue_id())::text and (select private.app_role()) = 'owner')));
create policy venue_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'venue-images' and (
    (select private.is_superadmin())
    or ((storage.foldername(name))[1] = (select private.app_venue_id())::text and (select private.app_role()) = 'owner')));
