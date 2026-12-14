-- F031 (orkestrator: dosljedno F114/F122): vlasnik lokala koji nije trial/active više ne može čitati/slati/mijenjati/brisati
-- slike u storage-u. Owner grana dobija private.venue_is_live(); superadmin grana ostaje nepromijenjena.
drop policy venue_images_select on storage.objects;
drop policy venue_images_insert on storage.objects;
drop policy venue_images_update on storage.objects;
drop policy venue_images_delete on storage.objects;

create policy venue_images_select on storage.objects for select to authenticated
  using (bucket_id = 'venue-images' and (
    (select private.is_superadmin())
    or ((storage.foldername(name))[1] = (select private.app_venue_id())::text and (select private.app_role()) = 'owner' and (select private.venue_is_live()))));
create policy venue_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'venue-images' and (
    (select private.is_superadmin())
    or ((storage.foldername(name))[1] = (select private.app_venue_id())::text and (select private.app_role()) = 'owner' and (select private.venue_is_live()))));
create policy venue_images_update on storage.objects for update to authenticated
  using (bucket_id = 'venue-images' and (
    (select private.is_superadmin())
    or ((storage.foldername(name))[1] = (select private.app_venue_id())::text and (select private.app_role()) = 'owner' and (select private.venue_is_live()))))
  with check (bucket_id = 'venue-images' and (
    (select private.is_superadmin())
    or ((storage.foldername(name))[1] = (select private.app_venue_id())::text and (select private.app_role()) = 'owner' and (select private.venue_is_live()))));
create policy venue_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'venue-images' and (
    (select private.is_superadmin())
    or ((storage.foldername(name))[1] = (select private.app_venue_id())::text and (select private.app_role()) = 'owner' and (select private.venue_is_live()))));
