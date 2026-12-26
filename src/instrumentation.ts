import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const started = performance.now();
    await import("../sentry.server.config");
    const { warnIfContactEmailMisconfigured, warnIfSocialMisconfigured } = await import("@/lib/email/env-check");
    warnIfContactEmailMisconfigured();
    warnIfSocialMisconfigured();
    // F230 (AS-119): koliko od hladnog starta odlazi na pripremu servera (ispisuje se uz meni, src/lib/guest/timing.ts)
    (globalThis as { __serverInitMs?: number }).__serverInitMs = Math.round(performance.now() - started);
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
