import { IMAGE_EXT } from "@/lib/menu/category-image";
import type { compressImage } from "@/lib/menu/image-compress";
import { isDefiniteRefusal } from "@/lib/storage/image-cleanup";
import type { LogoResult } from "@/lib/venue/settings";
import { reportFailure } from "@/lib/report-failure-client";

export type LogoUploadDeps = {
  compress: typeof compressImage;
  storageUpload: (path: string, blob: Blob) => Promise<{ error: { message?: string; statusCode?: string | number } | null }>;
  storageRemove?: (path: string) => Promise<void>;
  confirm: (input: { path: string }) => Promise<LogoResult>;
  /** Trenutna vrijednost `venues.logo_url` (putanja) — za provjeru kad je poziv servera pao nakon što je možda već upisao. */
  readStoredLogo?: () => Promise<string | null>;
  newId: () => string;
};

/** Klijent: smanji logo, otpremi ga u `venue-images/<venueId>/logo/...`, serveru pošalji samo putanju. */
export async function uploadLogoDirect(deps: LogoUploadDeps, venueId: string, file: Blob | null): Promise<LogoResult> {
  if (!file || file.size === 0) return { ok: false, error: "imageRequired" };
  const c = await deps.compress(file as File);
  if (!c.ok) return { ok: false, error: c.error === "imageTooLarge" || c.error === "imageBadType" || c.error === "imageRequired" ? c.error : "generic" };
  const ext = IMAGE_EXT[c.blob.type];
  if (!ext) return { ok: false, error: "imageBadType" };
  const path = `${venueId}/logo/${deps.newId()}.${ext}`;
  const up = await deps.storageUpload(path, c.blob);
  if (up.error) {
    const denied = String(up.error.statusCode) === "403" || /row-level security|unauthorized|not authorized/i.test(up.error.message ?? "");
    if (!denied) reportFailure("venue logo upload failed", up.error);
    return { ok: false, error: denied ? "forbidden" : "generic" };
  }
  let res: LogoResult;
  try {
    res = await deps.confirm({ path });
  } catch (e) {
    // Poziv je pukao (mreža/timeout): server je možda već upisao putanju. Objekat se NIKAD ne briše odavde (moguća trka sa
    // upisom koji je u toku); nereferencirane objekte čisti server pri sljedećoj potvrdi (confirmVenueLogo).
    let stored: string | null | undefined;
    try {
      stored = deps.readStoredLogo ? await deps.readStoredLogo() : undefined;
    } catch {
      stored = undefined;
    }
    if (stored === path) return { ok: true, url: null };
    reportFailure("venue logo confirm failed", e);
    return { ok: false, error: "generic" };
  }
  if (!res.ok && isDefiniteRefusal(res.error)) await removeQuietly(deps, path);
  return res;
}

async function removeQuietly(deps: LogoUploadDeps, path: string) {
  try {
    await deps.storageRemove?.(path);
  } catch (e) {
    reportFailure("venue logo cleanup failed", e); // najbolji pokušaj; server čisti loše objekte
  }
}
