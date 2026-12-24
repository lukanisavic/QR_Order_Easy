import QRCode from "qrcode";

/** QR se crta lokalno bibliotekom qrcode (nivo korekcije M); nema poziva spoljnog servisa. */
export function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 2 });
}

/** PNG verzija istog QR koda (data URL), crta se lokalno; veća rezolucija za štampu. */
export function qrPngDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, { type: "image/png", errorCorrectionLevel: "M", margin: 4, width: 1024 });
}

export function qrPngFileName(name: string): string {
  // Đ/đ nemaju dekompoziciju, pa se mapiraju na "dj"; š, č, ć, ž gube dijakritiku (\p{M}).
  const slug = name
    .replace(/Đ/g, "Dj")
    .replace(/đ/g, "dj")
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/[^\w-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return `qr-${slug || "sto"}.png`;
}
