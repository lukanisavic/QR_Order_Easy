"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { BTN, BTN_LINE, BTN_MAIN, FIELD } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { maxPaidUntil, podgoricaToday, type VenuePlanResult } from "@/lib/admin/venue-plan";
import { reportFailure } from "@/lib/report-failure-client";

export type PlanFn = (
  input: { venueId: string; change: "disable" } | { venueId: string; change: "enable" } | { venueId: string; change: "markPaid"; paidUntil: string },
) => Promise<VenuePlanResult>;

export function VenuePlanActions({
  venueId,
  venueName,
  status,
  paidUntil,
  change,
}: {
  venueId: string;
  venueName: string;
  status: "trial" | "active" | "disabled";
  paidUntil: string | null;
  change: PlanFn;
}) {
  const t = useTranslations("AdminVenues");
  const [pending, start] = useTransition();
  const [disableOpen, setDisableOpen] = useState(false);
  const [paidOpen, setPaidOpen] = useState(false);
  const [date, setDate] = useState(paidUntil ?? "");
  const [dateError, setDateError] = useState<string | null>(null);

  // AS-187: datum je ograničen na [danas, danas + 10 godina]; isto pravilo provjerava i server.
  const minDate = podgoricaToday(new Date());
  const maxDate = maxPaidUntil(minDate);

  const run = (input: Parameters<PlanFn>[0]) =>
    start(async () => {
      let r: VenuePlanResult;
      try {
        r = await change(input);
      } catch (e) {
        reportFailure("admin: action call failed", e);
        r = { ok: false, error: "generic" };
      }
      if (r.ok) {
        toast.success(t(`planDone.${r.change}`, { name: venueName }));
        setDisableOpen(false);
        setPaidOpen(false);
      } else if (r.error === "invalidDate") {
        setDateError(t("planErrors.invalidDate"));
      } else {
        toast.error(t(`planErrors.${r.error}`));
        setDisableOpen(false);
        setPaidOpen(false);
      }
    });

  const submitPaid = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < minDate || date > maxDate) {
      setDateError(t("planErrors.invalidDate"));
      return;
    }
    setDateError(null);
    run({ venueId, change: "markPaid", paidUntil: date });
  };

  return (
    <div className="flex w-full flex-wrap gap-2" data-testid="venue-plan-actions">
      {status === "disabled" ? (
        <Button type="button" className={BTN_MAIN} disabled={pending} onClick={() => run({ venueId, change: "enable" })}>
          {t("enable")}
        </Button>
      ) : (
        <Button type="button" variant="destructive" className={BTN} disabled={pending} onClick={() => setDisableOpen(true)}>
          {t("disable")}
        </Button>
      )}
      {status !== "disabled" ? (
        <Button type="button" variant="outline" className={BTN_LINE} disabled={pending} onClick={() => setPaidOpen(true)}>
          {t("markPaid")}
        </Button>
      ) : null}
      <Dialog open={disableOpen} onOpenChange={setDisableOpen}>
        <DialogContent data-testid="disable-dialog">
          <DialogHeader>
            <DialogTitle>{t("disableTitle")}</DialogTitle>
            <DialogDescription>{t("disableBody", { name: venueName })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" className={BTN_LINE} />}>{t("cancel")}</DialogClose>
            <Button type="button" variant="destructive" className={BTN} disabled={pending} onClick={() => run({ venueId, change: "disable" })}>
              {t("disableConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={paidOpen} onOpenChange={setPaidOpen}>
        <DialogContent data-testid="paid-dialog">
          <DialogHeader>
            <DialogTitle>{t("paidTitle")}</DialogTitle>
            <DialogDescription>{t("paidBody", { name: venueName })}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1">
            <label htmlFor={`paid-until-${venueId}`} className="text-base font-semibold">
              {t("paidUntilLabel")}
            </label>
            <Input className={FIELD} id={`paid-until-${venueId}`} type="date" min={minDate} max={maxDate} value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={dateError ? true : undefined} />
            {dateError ? (
              <p role="alert" className="text-base text-destructive" data-testid="paid-date-error">
                {dateError}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" className={BTN_LINE} />}>{t("cancel")}</DialogClose>
            <Button type="button" className={BTN_MAIN} disabled={pending} onClick={submitPaid}>
              {t("paidConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
