import type { PdfLogo } from "@/lib/qr/pdf";

const MAX_LOGO_BYTES = 5 * 1024 * 1024;

/** Dozvoljen je samo javni Storage ovog Supabase projekta (nikakvi proizvoljni URL-ovi). */
export function isOwnStorageLogoUrl(logoUrl: string, supabaseUrl: string | undefined): boolean {
  if (!supabaseUrl) return false;
  try {
    const u = new URL(logoUrl);
    const base = new URL(supabaseUrl);
    return u.protocol === base.protocol && u.host === base.host && u.pathname.startsWith("/storage/v1/object/public/");
  } catch {
    return false;
  }
}

export function sniffImage(b: Uint8Array): "png" | "jpg" | "webp" | null {
  if (b.length > 3 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length > 2 && b[0] === 0xff && b[1] === 0xd8) return "jpg";
  if (b.length > 11 && String.fromCharCode(b[0], b[1], b[2], b[3]) === "RIFF" && String.fromCharCode(b[8], b[9], b[10], b[11]) === "WEBP") return "webp";
  return null;
}

async function webpToPng(bytes: Uint8Array): Promise<Uint8Array | null> {
  try {
    const bmp = await createImageBitmap(new Blob([bytes as BlobPart], { type: "image/webp" }));
    const canvas = document.createElement("canvas");
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    canvas.getContext("2d")?.drawImage(bmp, 0, 0);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/png"));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

/** Vraća bajtove logoa spremne za PDF (PNG/JPG) ili null; kartice se štampaju i bez logoa. */
export async function loadVenueLogo(
  logoUrl: string | null,
  opts: {
    supabaseUrl?: string;
    fetchFn?: typeof fetch;
    convertWebp?: (b: Uint8Array) => Promise<Uint8Array | null>;
    /** Poziva se kad je logo zadat, ali se ne može ugraditi (F177/AS-185): vlasnik dobija obavijest, greška ide u Sentry. */
    onFail?: (reason: string) => void;
  } = {},
): Promise<PdfLogo | null> {
  if (!logoUrl) return null;
  const fail = (reason: string) => {
    opts.onFail?.(reason);
    return null;
  };
  if (!isOwnStorageLogoUrl(logoUrl, opts.supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL)) return fail("foreign_url");
  try {
    const r = await (opts.fetchFn ?? fetch)(logoUrl);
    if (!r.ok) return fail(`http_${r.status}`);
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_LOGO_BYTES) return fail("size");
    const kind = sniffImage(bytes);
    if (kind === "png" || kind === "jpg") return { bytes };
    if (kind === "webp") {
      const png = await (opts.convertWebp ?? webpToPng)(bytes);
      return png ? { bytes: png } : fail("webp_convert");
    }
    return fail("unknown_format");
  } catch {
    return fail("fetch_error");
  }
}
