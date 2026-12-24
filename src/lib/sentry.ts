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

/**
 * F192: redirect()/notFound() u Next.js rade preko izuzetka (digest NEXT_REDIRECT / NEXT_HTTP_ERROR_FALLBACK / NEXT_NOT_FOUND).
 * To je tok kontrole, ne greška: ne smije ići u Sentry.
 */
export function isFrameworkControlFlow(err: unknown): boolean {
  if (err === null || typeof err !== "object") return false;
  const digest = (err as { digest?: unknown }).digest;
  const message = (err as { message?: unknown }).message;
  const text = typeof digest === "string" ? digest : typeof message === "string" ? message : "";
  return text.startsWith("NEXT_REDIRECT") || text.startsWith("NEXT_NOT_FOUND") || text.startsWith("NEXT_HTTP_ERROR_FALLBACK");
}

type SentryEventLike = { exception?: { values?: { value?: string }[] } };

/** beforeSend: odbaci događaje koji su samo NEXT_REDIRECT / NEXT_NOT_FOUND. */
export function dropControlFlowEvent<T extends SentryEventLike>(event: T, hint?: { originalException?: unknown }): T | null {
  if (hint && isFrameworkControlFlow(hint.originalException)) return null;
  const values = event.exception?.values ?? [];
  if (values.length > 0 && values.every((v) => isFrameworkControlFlow({ message: v.value }))) return null;
  return event;
}
