import { IMAGE_EXT } from "@/lib/menu/category-image";
import type { compressImage } from "@/lib/menu/image-compress";
import type { LogoResult } from "@/lib/venue/settings";

export type LogoUploadDeps = {
  compress: typeof compressImage;
  storageUpload: (path: string, blob: Blob) => Promise<{ error: { message?: string; statusCode?: string | number } | null }>;
  storageRemove?: (path: string) => Promise<void>;
  confirm: (input: { path: string }) => Promise<LogoResult>;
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
    return { ok: false, error: denied ? "forbidden" : "generic" };
  }
  let res: LogoResult;
  try {
    res = await deps.confirm({ path });
  } catch {
    res = { ok: false, error: "generic" };
  }
  if (!res.ok) {
    try {
      await deps.storageRemove?.(path);
    } catch {
      // najbolji pokušaj; server čisti loše objekte
    }
  }
  return res;
}
