import * as Sentry from "@sentry/nextjs";
import { getSentryOptions } from "@/lib/sentry";

const options = getSentryOptions(process.env.NEXT_PUBLIC_SENTRY_DSN);
if (options) Sentry.init(options);
