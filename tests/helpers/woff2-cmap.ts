// F210: koji znakovi postoje u lokalnom .woff2 fontu (cmap tabela; woff2 je ne transformiše).
import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";

const TAGS = "cmap head hhea hmtx maxp name OS/2 post cvt fpgm glyf loca prep CFF VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill".split(" ");

export function woff2CodePoints(file: string): Set<number> {
  const b = readFileSync(file);
  if (b.toString("latin1", 0, 4) !== "wOF2") throw new Error("nije woff2");
  let p = 48;
  const base128 = () => {
    let v = 0;
    for (;;) {
      const byte = b[p++];
      v = v * 128 + (byte & 0x7f);
      if (!(byte & 0x80)) return v;
    }
  };
  const tables: { tag: string; length: number }[] = [];
  for (let i = 0; i < b.readUInt16BE(12); i++) {
    const flags = b[p++];
    let tag = TAGS[flags & 0x3f];
    if ((flags & 0x3f) === 0x3f) {
      tag = b.toString("latin1", p, p + 4);
      p += 4;
    }
    const version = flags >> 6;
    let length = base128();
    // glyf i loca su transformisani kad je verzija 0, ostale tabele kad je verzija različita od 0
    if (tag === "glyf" || tag === "loca" ? version === 0 : version !== 0) length = base128();
    tables.push({ tag, length });
  }
  const data = brotliDecompressSync(b.subarray(p, p + b.readUInt32BE(20)));
  let off = 0;
  for (const t of tables) {
    if (t.tag === "cmap") break;
    off += t.length;
  }
  const cmap = data.subarray(off);
  const out = new Set<number>();
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const s = cmap.subarray(cmap.readUInt32BE(4 + i * 8 + 4));
    const format = s.readUInt16BE(0);
    if (format === 4) {
      const n = s.readUInt16BE(6) / 2;
      for (let k = 0; k < n; k++) {
        const end = s.readUInt16BE(14 + k * 2);
        const start = s.readUInt16BE(16 + n * 2 + k * 2);
        for (let c = start; c <= end && c < 0xffff; c++) out.add(c);
      }
    } else if (format === 12) {
      for (let k = 0; k < s.readUInt32BE(12); k++) {
        for (let c = s.readUInt32BE(16 + k * 12); c <= s.readUInt32BE(20 + k * 12); c++) out.add(c);
      }
    }
  }
  return out;
}
