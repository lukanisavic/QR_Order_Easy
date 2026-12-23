import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isProbeAuthorized, sanitizeProbeId } from "@/lib/sentry-probe";
import { ProbeClient } from "./probe-client";

async function Probe({ searchParams }: { searchParams: Promise<{ token?: string; id?: string }> }) {
  const { token, id } = await searchParams;
  const probeId = sanitizeProbeId(id);
  if (!isProbeAuthorized(token) || !probeId) notFound();
  return <ProbeClient id={probeId} />;
}

/** Čuvana probna stranica za dokaz da browser greške stižu u Sentry; bez tačnog tokena 404. */
export default function SentryProbePage({ searchParams }: { searchParams: Promise<{ token?: string; id?: string }> }) {
  return (
    <Suspense fallback={null}>
      <Probe searchParams={searchParams} />
    </Suspense>
  );
}
