/**
 * F174 (AS-156, AS-067, AS-068): u bazi se čuva samo putanja slike, nikad URL.
 * - "<venue_id>/logo/<uuid>.<ext>" i "<venue_id>/categories/<category_id>-<uuid>.<ext>" su objekti u bucketu venue-images,
 * - "/galerija/<key>.webp" je ugrađena slika aplikacije.
 * Javni URL gradi aplikacija iz NEXT_PUBLIC_SUPABASE_URL.
 */
const BUCKET = "venue-images";
const GALLERY_PATH = /^\/galerija\/[a-z-]+\.webp$/;

/** Pretvara vrijednost iz baze u URL za prikaz (null ostaje null; /galerija/... ostaje relativno). */
export function storedImageUrl(value: string | null | undefined, supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL): string | null {
  if (!value) return null;
  if (GALLERY_PATH.test(value)) return value;
  // Baza čuva samo putanje; svaka druga vrijednost koja liči na URL ili apsolutnu/protokol-relativnu putanju se ne prikazuje.
  if (value.startsWith("/") || value.startsWith("\\") || /^[a-z][a-z0-9+.-]*:/i.test(value) || value.includes("..")) return null;
  if (!supabaseUrl) return null;
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${BUCKET}/${value}`;
}

/** Putanja objekta u Storage-u za vrijednost iz baze; null za galeriju (nema šta brisati). */
export function storedImagePath(value: string | null | undefined): string | null {
  if (!value || value.startsWith("/")) return null;
  if (/^https?:\/\//.test(value)) {
    const marker = `/${BUCKET}/`;
    const i = value.indexOf(marker);
    return i >= 0 ? value.slice(i + marker.length) : null;
  }
  return /^[0-9a-f-]{36}\//.test(value) ? value : null;
}
