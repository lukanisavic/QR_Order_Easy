import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

export function VenueCard({ venue, labels, actions }: { venue: VenueRow; labels: VenueCardLabels; actions?: ReactNode }) {
  const pending = venue.status === "pending";
  return (
    <Card
      data-testid="venue-card"
      data-status={venue.status}
      data-pending={pending ? "true" : undefined}
      className={pending ? "ring-2 ring-amber-500" : undefined}
    >
      <CardHeader>
        <CardTitle>{venue.name}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={pending ? "destructive" : "secondary"} data-testid="venue-status">
            {labels.status}
          </Badge>
          {labels.pendingFlag ? (
            <span className="font-medium text-amber-700" data-testid="venue-pending-flag">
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
          <p role="alert" className="font-medium text-amber-700" data-testid="venue-paid-expired">
            {labels.paidExpired}
          </p>
        ) : null}
        {actions}
      </CardContent>
    </Card>
  );
}
