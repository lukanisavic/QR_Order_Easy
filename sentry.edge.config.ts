import * as Sentry from "@sentry/nextjs";
import { dropControlFlowEvent, getSentryOptions } from "@/lib/sentry";

const options = getSentryOptions(process.env.NEXT_PUBLIC_SENTRY_DSN);
if (options) Sentry.init({ ...options, beforeSend: dropControlFlowEvent });
