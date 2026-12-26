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
import { StaffIcon } from "@/components/staff/icons";
import { BTN_PRIMARY, ERROR_BOX, PLAIN_BUTTON } from "@/components/staff/ui";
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
      className="flex min-w-0 flex-[1_1_340px] items-center gap-3.5 rounded-2xl border-2 border-primary bg-accent px-3.5 py-3 text-left text-foreground"
      data-testid="service-request-card"
      data-request-id={request.id}
      data-kind={request.kind}
    >
      <StaffIcon name={request.kind} size={30} />
      <div className="min-w-0 flex-1">
        <h3 className="text-lg leading-tight font-bold [overflow-wrap:anywhere]" data-testid="request-table">
          {request.table_name ?? t("noTable")}
        </h3>
        <p className="text-base leading-snug">
          <span data-testid="request-kind">{t(`kind.${request.kind}`)}</span>
          {now !== null && ", "}
          <TimeAgo createdAt={request.created_at} now={now} className="" />
        </p>
      </div>
      {/* tamno dugme na narandžastoj kartici: ne smije se stopiti s podlogom */}
      <Button type="button" className={`${BTN_PRIMARY} shrink-0 bg-foreground text-background hover:bg-foreground/85`} disabled={busy} onClick={() => void resolve()} data-testid="request-resolve">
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
    <section className="mb-6" aria-label={t("title")} data-testid="service-requests">
      <h2 className="sr-only">{t("title")}</h2>
      {requestsFailed && (
        <div role="alert" className={`${ERROR_BOX} mb-3`} data-testid="requests-error">
          <p>{t("loadError")}</p>
          <button type="button" className={PLAIN_BUTTON} onClick={() => void reload(true)}>
            {t("retry")}
          </button>
        </div>
      )}
      <ul className="flex flex-wrap gap-3.5" data-testid="service-request-list">
        {requests.map((r) => (
          <ServiceRequestCard key={r.id} request={r} now={now} />
        ))}
      </ul>
    </section>
  );
}
