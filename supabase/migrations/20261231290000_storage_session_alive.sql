-- F194: opozvana sesija (session_alive) vazi i za storage. Stari access token (JWT) nakon resetovanja lozinke
-- ne smije slati/mijenjati/brisati/citati slike u bucketu venue-images. RESTRICTIVE politika (AND sa postojecim)
-- samo za ulogu "authenticated"; gost (anon) i dalje cita javne slike preko public bucket URL-a.
create policy session_alive on storage.objects as restrictive for all to authenticated
  using ((select private.session_alive())) with check ((select private.session_alive()));
