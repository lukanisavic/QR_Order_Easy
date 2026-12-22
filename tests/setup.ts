import "@testing-library/jest-dom/vitest";
import nextEnv from "@next/env";
import { liveEnvProblem } from "./helpers/live-env";

// U CI-ju (CI_REAL_DB=1) ili uz REQUIRE_LIVE=1 žive testove protiv baze ne smijemo tiho preskakati: ako ključevi nedostaju, pada glasno.
// Lokalno uz REQUIRE_LIVE=1 ključevi dolaze iz .env datoteka (isto kao u samim živim testovima).
if (process.env.REQUIRE_LIVE === "1") nextEnv.loadEnvConfig(process.cwd());
const liveProblem = liveEnvProblem(process.env);
if (liveProblem) throw new Error(liveProblem);

// QR adrese zahtijevaju apsolutni sajt (NEXT_PUBLIC_SITE_URL); testovi dobijaju zadanu vrijednost.
process.env.NEXT_PUBLIC_SITE_URL ||= "https://qr.example.test";

// jsdom nema IntersectionObserver (koristi ga useInView na landing stranici): neutralan stub, nikad ne javlja presjek.
if (typeof globalThis.IntersectionObserver === "undefined") {
  globalThis.IntersectionObserver = class {
    readonly root = null;
    readonly rootMargin = "";
    readonly thresholds = [];
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
}
