import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
    const { warnIfContactEmailMisconfigured, warnIfSocialMisconfigured } = await import("@/lib/email/env-check");
    warnIfContactEmailMisconfigured();
    warnIfSocialMisconfigured();
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
