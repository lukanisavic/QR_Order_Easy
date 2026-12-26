"use client";
/**
 * F056: dugmad Prihvati / Odbij na kartici porudžbine na čekanju (AS-129, AS-130).
 * Izmjene idu preko Server Actions; dok traje zahtjev dugmad kartice su zaključana; razlog se ne gubi pri grešci.
 */
import * as Sentry from "@sentry/nextjs";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { acceptOrderAction, advanceOrderAction, rejectOrderAction } from "@/app/osoblje/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useStaffOrders } from "@/components/staff/staff-orders-provider";
import { BTN_OUTLINE, BTN_PRIMARY } from "@/components/staff/ui";
import { REJECT_REASON_MAX, clampReason, hasVisibleChar, reasonLength } from "@/lib/orders/status";
import { nextAdvance, reasonError, type AdvanceStatus, type OrderActionResult } from "@/lib/staff/order-actions";

export function OrderActions({ orderId }: { orderId: string }) {
  const t = useTranslations("StaffOrderActions");
  const { applyOrder, reload } = useStaffOrders();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);

  // Ako drugi zaposleni obradi porudžbinu dok je dijalog otvoren, kartica (a s njom dijalog) nestane: objasni zašto.
  const openRef = useRef(false);
  const selfDone = useRef(false);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useEffect(
    () => () => {
      // Dok je naš zahtjev u toku (lock), ishod javlja sam zahtjev: Realtime je mogao stići prije odgovora.
      if (openRef.current && !selfDone.current && !lock.current) toast.error(t("errors.invalid_transition"));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- samo pri uklanjanju kartice
    [],
  );

  async function run(call: () => Promise<OrderActionResult>, successKey: string): Promise<boolean> {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try {
      const r = await call();
      if (r.ok) {
        selfDone.current = true;
        if (r.order) applyOrder(r.order);
        else void reload(true);
        toast.success(t(successKey));
        return true;
      }
      if (r.error === "reason_required" || r.error === "reason_too_long") {
        setFieldError(t(`errors.${r.error}`));
        return false;
      }
      toast.error(t(`errors.${r.error}`));
      if (r.error === "invalid_transition" || r.error === "not_found") {
        setOpen(false);
        void reload(true);
        return true;
      }
      return false;
    } catch (e) {
      // Mreža: razlog ostaje u polju, korisnik može ponovo.
      Sentry.captureException(e);
      toast.error(t("errors.network"));
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const accept = () => void run(() => acceptOrderAction(orderId), "accepted");
  const reject = async () => {
    const err = reasonError(reason);
    if (err) {
      setFieldError(t(`errors.${err}`));
      return;
    }
    setFieldError(null);
    if (await run(() => rejectOrderAction(orderId, reason), "rejected")) {
      setOpen(false);
      setReason("");
    }
  };

  return (
    <div className="mt-3.5 flex gap-2" data-testid="order-actions">
      <Button type="button" className={`${BTN_PRIMARY} flex-1`} disabled={busy} onClick={accept} data-testid="order-accept">
        {t("accept")}
      </Button>
      <Button type="button" variant="outline" className={`${BTN_OUTLINE} min-w-24`} disabled={busy} onClick={() => setOpen(true)} data-testid="order-reject">
        {t("reject")}
      </Button>
      <Dialog open={open} onOpenChange={(o) => (busy ? null : setOpen(o))}>
        <DialogContent data-testid="reject-dialog" className="max-h-[calc(100dvh-2rem)] overflow-y-auto text-base sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="pr-12 text-xl leading-tight font-bold">{t("rejectTitle")}</DialogTitle>
            <DialogDescription className="text-base">{t("rejectBody")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <label htmlFor={`reject-reason-${orderId}`} className="text-base font-semibold">
              {t("reasonLabel")}
            </label>
            <textarea
              id={`reject-reason-${orderId}`}
              data-testid="reject-reason"
              className="min-h-28 w-full rounded-xl border-[1.5px] border-input bg-card p-3 text-base focus-visible:outline-2"
              value={reason}
              aria-invalid={fieldError !== null}
              onChange={(e) => {
                setReason(clampReason(e.target.value));
                setFieldError(null);
              }}
            />
            <p className="text-right text-sm text-muted-foreground">
              {reasonLength(reason)}/{REJECT_REASON_MAX}
            </p>
            {fieldError && (
              <p role="alert" className="text-sm text-destructive" data-testid="reject-error">
                {fieldError}
              </p>
            )}
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" className={BTN_OUTLINE} disabled={busy} />}>{t("cancel")}</DialogClose>
            <Button type="button" variant="destructive" className={`${BTN_PRIMARY} border-destructive`} disabled={busy || !hasVisibleChar(reason)} onClick={() => void reject()} data-testid="reject-confirm">
              {t("confirmReject")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** F057: jedno dugme za sljedeći status (Počni pripremu -> Spremno -> Posluženo); nema vraćanja unazad. */
export function OrderAdvance({ orderId, status }: { orderId: string; status: string }) {
  const t = useTranslations("StaffOrderActions");
  const { applyOrder, reload } = useStaffOrders();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const next: AdvanceStatus | null = nextAdvance(status);
  if (!next) return null;

  async function go(to: AdvanceStatus) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const r = await advanceOrderAction(orderId, to);
      if (r.ok) {
        if (r.order) applyOrder(r.order);
        else void reload(true);
        toast.success(t(`advanced.${to}`));
        return;
      }
      toast.error(t(`errors.${r.error}`));
      if (r.error === "invalid_transition" || r.error === "not_found") void reload(true);
    } catch (e) {
      Sentry.captureException(e);
      toast.error(t("errors.network"));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="mt-3.5" data-testid="order-advance-wrap">
      <Button type="button" className={`${BTN_PRIMARY} w-full`} disabled={busy} onClick={() => void go(next)} data-testid="order-advance">
        {t(`advance.${next}`)}
      </Button>
    </div>
  );
}
