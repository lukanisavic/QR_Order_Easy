/**
 * F031: preuzima ugrađenu galeriju slika kategorija (Unsplash, 800 px WebP) u public/galerija i generiše IZVORI.md.
 * Idempotentno: postojeće slike se ne preuzimaju ponovo. Greška => poruka i izlaz 1, bez djelimičnih fajlova.
 * Pokretanje: npx tsx scripts/build-gallery.ts
 */
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { GALLERY, renderSources } from "../src/lib/menu/gallery";

const dir = path.join(process.cwd(), "public", "galerija");

async function exists(p: string): Promise<boolean> {
  return readFile(p).then(() => true, () => false);
}

async function main(): Promise<void> {
  await mkdir(dir, { recursive: true });
  const fetched: { file: string; tmp: string }[] = [];
  try {
    for (const g of GALLERY) {
      const target = path.join(dir, g.file);
      if (await exists(target)) continue;
      const res = await fetch(`https://images.unsplash.com/${g.unsplashFile}?w=800&q=75&fit=max&auto=format`);
      if (!res.ok) throw new Error(`Preuzimanje ${g.key} nije uspjelo (HTTP ${res.status})`);
      const webp = await sharp(Buffer.from(await res.arrayBuffer())).resize({ width: 800, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
      const tmp = `${target}.tmp`;
      await writeFile(tmp, webp);
      fetched.push({ file: target, tmp });
    }
  } catch (e) {
    for (const f of fetched) await rm(f.tmp, { force: true });
    throw e;
  }
  for (const f of fetched) await rename(f.tmp, f.file);
  await writeFile(path.join(dir, "IZVORI.md"), renderSources(), "utf8");
  console.log(`Galerija: ${GALLERY.length} slika (${fetched.length} novih), IZVORI.md zapisan.`);
}

main().catch((e: unknown) => {
  console.error(`Greška: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
