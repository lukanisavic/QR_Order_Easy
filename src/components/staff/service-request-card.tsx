"use client";
/**
 * F058: pozivi konobara i zahtjevi za plaćanje u listi osoblja (AS-133, AS-134).
 * F164 (AS-190): kartica plaćanja nema nikakav iznos računa: samo sto, način plaćanja i vrijeme.
 * Prikaz iz StaffOrdersProvider-a; dugme „Riješeno" ide preko Server Action-a (nije brisanje, bez dijaloga potvrde).
 */
import * as Sentry from "@sentry/nextjs";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { resolveRequestAction } from "@/app/osoblje/actions";
import { Button } from "@/components/ui/button";
import { useStaffOrders } from "@/components/staff/staff-orders-provider";
import { TimeAgo } from "@/components/staff/time-ago";
import type { StaffRequest } from "@/lib/staff/requests";

export function ServiceRequestCard({ request, now }: { request: StaffRequest; now: number | null }) {
  const t = useTranslations("StaffRequests");
  const { applyRequest, reload } = useStaffOrders();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function resolve() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const r = await resolveRequestAction(request.id);
      if (r.ok) {
        if (r.request) applyRequest(r.request);
        else void reload(true);
        toast.success(t("resolvedToast"));
        return;
      }
      if (r.error === "already_resolved" || r.error === "not_found") {
        // Drugi zaposleni je bio brži: nije greška, samo obavijest; kartica nestaje poslije osvježavanja.
        toast.info(t(`errors.${r.error}`));
        void reload(true);
        return;
      }
      toast.error(t(`errors.${r.error}`));
    } catch (e) {
      Sentry.captureException(e);
      toast.error(t("errors.network"));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <li
      className="rounded-md border-2 border-amber-500 bg-amber-50 p-3 text-left text-amber-950 dark:bg-amber-950 dark:text-amber-50"
      data-testid="service-request-card"
      data-request-id={request.id}
      data-kind={request.kind}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold" data-testid="request-table">
          {request.table_name ?? t("noTable")}
        </h3>
        <span className="rounded bg-amber-500 px-2 py-0.5 text-sm font-semibold text-black" data-testid="request-kind">
          {t(`kind.${request.kind}`)}
        </span>
      </div>
      <TimeAgo createdAt={request.created_at} now={now} />
      <Button type="button" className="mt-3 min-h-11 w-full" disabled={busy} onClick={() => void resolve()} data-testid="request-resolve">
        {t("resolve")}
      </Button>
    </li>
  );
}

export function ServiceRequestList({ now }: { now: number | null }) {
  const t = useTranslations("StaffRequests");
  const { requests, requestsFailed, reload } = useStaffOrders();
  if (requests.length === 0 && !requestsFailed) return null;
  return (
    <section className="mb-4" aria-label={t("title")} data-testid="service-requests">
      <h2 className="mb-2 text-left text-base font-semibold">{t("title")}</h2>
      {requestsFailed && (
        <div role="alert" className="mb-2 space-y-2" data-testid="requests-error">
          <p>{t("loadError")}</p>
          <button type="button" className="min-h-11 rounded-md border px-4 text-sm focus-visible:outline-2" onClick={() => void reload(true)}>
            {t("retry")}
          </button>
        </div>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="service-request-list">
        {requests.map((r) => (
          <ServiceRequestCard key={r.id} request={r} now={now} />
        ))}
      </ul>
    </section>
  );
}
