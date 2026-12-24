/**
 * F198 (AS-119): profil mjerenja brzine menija gosta. Vrijednosti su Lighthouse "mobile slow 4G" u DevTools
 * ekvivalentu (throttlingMethod=devtools): kašnjenje zahtjeva 150 ms x 3,75 = 562,5 ms, propusnost x 0,9, CPU 4x.
 * Izvor: https://github.com/GoogleChrome/lighthouse/blob/main/core/config/constants.js (mobileSlow4G), provjereno 2026-12-24.
 * Vrijednosti čuva tests/unit/AS-119-perf-profile.test.ts: prag i usporenje se ne smiju olabaviti.
 */
import { rm } from "node:fs/promises";
import path from "node:path";

export const LCP_BUDGET_MS = 3000;

export const SLOW_4G = {
  latencyMs: 150 * 3.75,
  downloadKbps: 1.6 * 1024 * 0.9,
  uploadKbps: 750 * 0.9,
  cpuSlowdown: 4,
} as const;

/** Parametri za CDP Network.emulateNetworkConditions (propusnost je u bajtovima po sekundi). */
export function cdpNetworkConditions() {
  return {
    offline: false,
    latency: SLOW_4G.latencyMs,
    downloadThroughput: (SLOW_4G.downloadKbps * 1024) / 8,
    uploadThroughput: (SLOW_4G.uploadKbps * 1024) / 8,
  };
}

/** Briše keš optimizatora slika (next start), da hladni uzorak stvarno plati obradu slike. */
export async function clearImageCache(root: string = process.cwd()): Promise<void> {
  await rm(path.join(root, ".next", "cache", "images"), { recursive: true, force: true });
}
