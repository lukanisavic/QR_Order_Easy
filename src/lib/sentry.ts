import type { ExhaustiveDataCollection } from "@sentry/nextjs";
import { scrubBreadcrumb, scrubEvent, scrubSpan } from "./sentry-scrub";

export const TRACES_SAMPLE_RATE = 0.1;

/**
 * F202 (AS-167): šta SDK smije sam da skuplja. U SDK 11 `sendDefaultPii` više ne postoji i sve je UKLJUČENO dok se
 * ovdje ne isključi. `ExhaustiveDataCollection` obara typecheck kada nova verzija doda kategoriju.
 * https://docs.sentry.io/platforms/javascript/configuration/options/#dataCollection
 */
export const DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: false, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 5,
} satisfies ExhaustiveDataCollection;

let warned = false;

/** Vraća opcije za Sentry.init (server, edge i browser) ili null kada DSN nije postavljen (Sentry isključen). */
export function getSentryOptions(dsn: string | undefined) {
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
    // browser nema VERCEL_ENV: next.config ga ugrađuje kao NEXT_PUBLIC_VERCEL_ENV (F206), da preview ne liči na produkciju
    environment: process.env.VERCEL_ENV || process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
    dataCollection: DATA_COLLECTION,
    beforeSend,
    // SDK 11 šalje spanove pojedinačno (traceLifecycle "stream"): beforeSendTransaction se tada ne poziva.
    beforeSendSpan: scrubSpan,
    beforeBreadcrumb: scrubBreadcrumb,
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

/** Jedini beforeSend: prvo odbaci tok kontrole, zatim očisti lične podatke. */
export function beforeSend<T extends SentryEventLike>(event: T, hint?: { originalException?: unknown }): T | null {
  const kept = dropControlFlowEvent(event, hint);
  return kept === null ? null : scrubEvent(kept);
}
