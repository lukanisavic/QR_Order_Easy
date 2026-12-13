export const TRACES_SAMPLE_RATE = 0.1;

export type SentryOptions = {
  dsn: string;
  tracesSampleRate: number;
  sendDefaultPii: false;
  environment: string | undefined;
};

let warned = false;

/** Vraća opcije za Sentry ili null kada DSN nije postavljen (Sentry isključen). */
export function getSentryOptions(dsn: string | undefined): SentryOptions | null {
  if (!dsn || dsn.trim() === "") {
    if (process.env.NODE_ENV === "production" && !warned) {
      warned = true;
      console.warn("Sentry je isključen: NEXT_PUBLIC_SENTRY_DSN nije postavljen u produkciji.");
    }
    return null;
  }
  return {
    dsn: dsn.trim(),
    tracesSampleRate: TRACES_SAMPLE_RATE,
    sendDefaultPii: false,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
  };
}

/** Samo za testove. */
export function resetSentryWarning() {
  warned = false;
}
