import type { ReactNode } from "react";
import { CARD } from "@/components/panel/ui";
import type { VenueRow } from "@/lib/admin/venues";

export type VenueCardLabels = {
  status: string;
  trialEnds: string;
  trialEndsValue: string | null;
  noTrial: string;
  pendingFlag: string | null;
  paidUntil?: string;
  paidUntilValue?: string | null;
  paidExpired?: string | null;
};

const STATUS_PILL: Record<string, string> = {
  pending: "bg-accent text-accent-foreground",
  trial: "bg-secondary text-secondary-foreground",
  active: "bg-brand-navy text-white",
  disabled: "border border-destructive text-destructive",
  rejected: "border border-destructive text-destructive",
};

export function VenueCard({ venue, labels, actions }: { venue: VenueRow; labels: VenueCardLabels; actions?: ReactNode }) {
  const pending = venue.status === "pending";
  return (
    <div
      data-testid="venue-card"
      data-status={venue.status}
      data-pending={pending ? "true" : undefined}
      className={`${CARD} flex min-w-0 flex-col gap-2 text-base ${pending ? "border-2 border-primary" : ""}`}
    >
      <h3 className="text-xl font-bold [overflow-wrap:anywhere]">{venue.name}</h3>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-0.5 text-sm font-semibold ${STATUS_PILL[venue.status] ?? "bg-muted"}`} data-testid="venue-status">
          {labels.status}
        </span>
        {labels.pendingFlag ? (
          <span className="font-semibold text-accent-foreground" data-testid="venue-pending-flag">
            {labels.pendingFlag}
          </span>
        ) : null}
      </div>
      {venue.status === "trial" ? (
        <p data-testid="venue-trial">
          {labels.trialEnds}: {labels.trialEndsValue ?? labels.noTrial}
        </p>
      ) : null}
      {venue.status === "active" && labels.paidUntil && labels.paidUntilValue ? (
        <p data-testid="venue-paid-until">
          {labels.paidUntil}: {labels.paidUntilValue}
        </p>
      ) : null}
      {labels.paidExpired ? (
        <p role="alert" className="rounded-xl bg-accent px-3 py-2 font-semibold text-accent-foreground" data-testid="venue-paid-expired">
          {labels.paidExpired}
        </p>
      ) : null}
      {actions ? <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">{actions}</div> : null}
    </div>
  );
}
