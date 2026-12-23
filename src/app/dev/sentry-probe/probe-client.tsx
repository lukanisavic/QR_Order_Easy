"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/** Baca označenu grešku u browseru i šalje je u Sentry. */
export function ProbeClient({ id }: { id: string }) {
  useEffect(() => {
    Sentry.withScope((scope) => {
      scope.setTag("probe_id", id);
      scope.setTag("probe_side", "browser");
      Sentry.captureException(new Error(`Sentry probe (browser) ${id}`));
    });
    void Sentry.flush(5000);
  }, [id]);
  return <p data-testid="probe-sent">probe {id}</p>;
}
