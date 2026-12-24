import * as Sentry from "@sentry/nextjs";
import { dropControlFlowEvent, getSentryOptions } from "@/lib/sentry";

// Bez Session Replay (privatnost). NEXT_PUBLIC_* se čita statički.
const options = getSentryOptions(process.env.NEXT_PUBLIC_SENTRY_DSN);
if (options) Sentry.init({ ...options, beforeSend: dropControlFlowEvent });

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
