import jsQR from "jsqr";

/**
 * Rasterizuje SVG QR koda (crne linije debljine 1 u <path stroke>) u RGBA piksele i dekodira ga.
 * Parser razumije opšte SVG komande putanje (M m L l H h V v Z z); za nepoznatu komandu ili neočekivan
 * oblik baca grešku koja objašnjava šta je biblioteka promijenila, umjesto da pukne na `!` ili `undefined`.
 */
export function decodeQrSvg(svg: string): string | undefined {
  const vb = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(svg);
  if (!vb) throw new Error("QR SVG: nema viewBox koji počinje od 0 0");
  const size = Math.ceil(Number(vb[1]));
  // moduli su <path stroke=… d=…>; <path fill=…> je samo bijela pozadina
  const tag = [...svg.matchAll(/<path\b[^>]*>/g)].map((m) => m[0]).find((t) => /\bstroke="(?!none)[^"]+"/.test(t));
  const d = tag ? /\bd="([^"]+)"/.exec(tag)?.[1] : undefined;
  if (!d) throw new Error("QR SVG: nema <path stroke=… d=…> elementa sa modulima");
  const scale = 8;
  const w = size * scale;
  const px = new Uint8ClampedArray(w * w * 4).fill(255);
  const fill = (x0: number, y0: number, x1: number, y1: number) => {
    // linija debljine 1 centrirana na liniji (qrcode crta horizontalne linije na y + 0.5)
    const xa = Math.round(Math.min(x0, x1) * scale);
    const xb = Math.round(Math.max(x0, x1) * scale);
    const ya = Math.round((Math.min(y0, y1) - (y0 === y1 ? 0.5 : 0)) * scale);
    const yb = y0 === y1 ? ya + scale : Math.round(Math.max(y0, y1) * scale);
    for (let y = Math.max(0, ya); y < Math.min(w, yb); y++)
      for (let x = Math.max(0, xa); x < Math.min(w, xb); x++) {
        const i = (y * w + x) * 4;
        px[i] = px[i + 1] = px[i + 2] = 0;
      }
  };
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  for (const m of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const cmd = m[1];
    const n = (m[2].match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
    const rel = cmd === cmd.toLowerCase();
    switch (cmd.toUpperCase()) {
      case "M":
        x = rel ? x + n[0] : n[0];
        y = rel ? y + n[1] : n[1];
        sx = x;
        sy = y;
        for (let i = 2; i + 1 < n.length; i += 2) {
          const nx = rel ? x + n[i] : n[i];
          const ny = rel ? y + n[i + 1] : n[i + 1];
          fill(x, y, nx, ny);
          x = nx;
          y = ny;
        }
        break;
      case "L":
        for (let i = 0; i + 1 < n.length; i += 2) {
          const nx = rel ? x + n[i] : n[i];
          const ny = rel ? y + n[i + 1] : n[i + 1];
          fill(x, y, nx, ny);
          x = nx;
          y = ny;
        }
        break;
      case "H":
        for (const v of n) {
          const nx = rel ? x + v : v;
          fill(x, y, nx, y);
          x = nx;
        }
        break;
      case "V":
        for (const v of n) {
          const ny = rel ? y + v : v;
          fill(x, y, x, ny);
          y = ny;
        }
        break;
      case "Z":
        fill(x, y, sx, sy);
        x = sx;
        y = sy;
        break;
      default:
        throw new Error(`QR SVG: nepodržana SVG komanda putanje "${cmd}" (biblioteka qrcode je promijenila izlaz; proširi decodeQrSvg)`);
    }
  }
  return jsQR(px, w, w)?.data;
}
