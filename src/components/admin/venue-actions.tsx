"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { BTN, BTN_LINE, BTN_MAIN } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { VenueDecisionResult } from "@/lib/admin/venue-decision";
import { reportFailure } from "@/lib/report-failure-client";

export type DecideFn = (venueId: string, decision: "approve" | "reject") => Promise<VenueDecisionResult>;

export function VenueActions({ venueId, venueName, decide }: { venueId: string; venueName: string; decide: DecideFn }) {
  const t = useTranslations("AdminVenues");
  const [pending, start] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const run = (decision: "approve" | "reject") =>
    start(async () => {
      let r: VenueDecisionResult;
      try {
        r = await decide(venueId, decision);
      } catch (e) {
        reportFailure("admin: action call failed", e);
        r = { ok: false, error: "generic" };
      }
      if (r.ok) toast.success(t(decision === "approve" ? "approved" : "rejected", { name: venueName }));
      else toast.error(t(`decisionErrors.${r.error}`));
      setConfirmOpen(false);
    });

  return (
    <div className="flex w-full flex-wrap gap-2" data-testid="venue-actions">
      <Button type="button" className={BTN_MAIN} disabled={pending} onClick={() => run("approve")}>
        {t("approve")}
      </Button>
      <Button type="button" variant="destructive" className={BTN} disabled={pending} onClick={() => setConfirmOpen(true)}>
        {t("reject")}
      </Button>
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent data-testid="reject-dialog">
          <DialogHeader>
            <DialogTitle>{t("rejectTitle")}</DialogTitle>
            <DialogDescription>{t("rejectBody", { name: venueName })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" className={BTN_LINE} />}>{t("cancel")}</DialogClose>
            <Button type="button" variant="destructive" className={BTN} disabled={pending} onClick={() => run("reject")}>
              {t("rejectConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
