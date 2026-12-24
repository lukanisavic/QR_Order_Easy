import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isProbeAuthorized, sanitizeProbeId } from "@/lib/sentry-probe";
import { ProbeClient } from "./probe-client";

async function Probe({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const token = (await headers()).get("x-probe-token");
  const { id } = await searchParams;
  const probeId = sanitizeProbeId(id);
  if (!isProbeAuthorized(token) || !probeId) notFound();
  return <ProbeClient id={probeId} />;
}

/** Čuvana probna stranica za dokaz da browser greške stižu u Sentry; bez tačnog zaglavlja x-probe-token 404 (status daje proxy.ts). */
export default function SentryProbePage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  return (
    <Suspense fallback={null}>
      <Probe searchParams={searchParams} />
    </Suspense>
  );
}
