export const TRACES_SAMPLE_RATE = 0.1;

export type SentryOptions = {
  dsn: string;
  tracesSampleRate: number;
  sendDefaultPii: false;
};

/** Vraća opcije za Sentry ili null kada DSN nije postavljen (Sentry isključen). */
export function getSentryOptions(dsn: string | undefined): SentryOptions | null {
  if (!dsn || dsn.trim() === "") return null;
  return { dsn: dsn.trim(), tracesSampleRate: TRACES_SAMPLE_RATE, sendDefaultPii: false };
}
