import QRCode from "qrcode";

/** QR se crta lokalno bibliotekom qrcode (nivo korekcije M); nema poziva spoljnog servisa. */
export function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 2 });
}
