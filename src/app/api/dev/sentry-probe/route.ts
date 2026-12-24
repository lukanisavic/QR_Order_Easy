import * as Sentry from "@sentry/nextjs";
import { connection } from "next/server";
import { isProbeAuthorized, sanitizeProbeId } from "@/lib/sentry-probe";

/** Čuvana probna ruta: samo uz tačan x-probe-token šalje označenu grešku u Sentry; inače 404. */
export async function GET(request: Request) {
  await connection();
  const id = sanitizeProbeId(new URL(request.url).searchParams.get("id"));
  if (!isProbeAuthorized(request.headers.get("x-probe-token")) || !id) {
    return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  }
  let eventId = "";
  Sentry.withScope((scope) => {
    scope.setTag("probe_id", id);
    scope.setTag("probe_side", "server");
    eventId = Sentry.captureException(new Error(`Sentry probe (server) ${id}`));
  });
  const flushed = await Sentry.flush(5000);
  return Response.json({ ok: true, id, eventId, flushed }, { headers: { "cache-control": "no-store" } });
}
