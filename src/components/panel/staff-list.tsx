"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { BTN, BTN_LINE, BTN_MAIN, CARD, FIELD } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { StaffManageResult } from "@/lib/auth/staff";
import { reportFailure } from "@/lib/report-failure-client";

export type StaffRow = { id: string; username: string };
type Props = {
  staff: StaffRow[];
  setPassword: (staffId: string, password: string) => Promise<StaffManageResult>;
  remove: (staffId: string) => Promise<StaffManageResult>;
};

export function StaffList({ staff, setPassword, remove }: Props) {
  const t = useTranslations("PanelStaff");
  const [pending, start] = useTransition();
  const [pwFor, setPwFor] = useState<StaffRow | null>(null);
  const [rmFor, setRmFor] = useState<StaffRow | null>(null);
  const [password, setPasswordValue] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const run = async (fn: () => Promise<StaffManageResult>): Promise<StaffManageResult> => {
    try {
      return await fn();
    } catch (e) {
      reportFailure("panel: action call failed", e);
      return { ok: false, error: "generic" };
    }
  };

  const submitPassword = (e: FormEvent) => {
    e.preventDefault();
    if (!pwFor) return;
    const target = pwFor;
    start(async () => {
      const r = await run(() => setPassword(target.id, password));
      if (r.ok) {
        setErr(null);
        setPwFor(null);
        setPasswordValue("");
        if (r.warning === "sessionsNotRevoked") toast.warning(t("passwordSavedNotRevoked"));
        else toast.success(t("passwordSaved"));
      } else setErr(t(`errors.${r.error}`));
    });
  };

  const confirmRemove = () => {
    if (!rmFor) return;
    const target = rmFor;
    start(async () => {
      const r = await run(() => remove(target.id));
      setRmFor(null);
      if (r.ok) toast.success(t("removed"));
      else toast.error(t(`errors.${r.error}`));
    });
  };

  return (
    <>
      <ul className={`${CARD} divide-y py-1`} data-testid="staff-list" aria-label={t("listLabel")}>
        {staff.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3" data-testid="staff-row">
            <span className="min-w-0 text-lg font-semibold [overflow-wrap:anywhere]">{s.username}</span>
            <span className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className={BTN_LINE}
                onClick={() => {
                  setErr(null);
                  setPasswordValue("");
                  setPwFor(s);
                }}
              >
                {t("newPassword")}
              </Button>
              <Button type="button" variant="destructive" className={BTN} onClick={() => setRmFor(s)}>
                {t("removeAction")}
              </Button>
            </span>
          </li>
        ))}
      </ul>

      <Dialog open={pwFor !== null} onOpenChange={(o) => !o && setPwFor(null)}>
        <DialogContent>
          <form onSubmit={submitPassword} className="flex flex-col gap-3" data-testid="staff-password-form">
            <DialogHeader>
              <DialogTitle>{t("passwordTitle", { name: pwFor?.username ?? "" })}</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-1.5">
              <Label className="text-base" htmlFor="staff-new-password">{t("newPassword")}</Label>
              <Input
                className={FIELD}
                id="staff-new-password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPasswordValue(e.target.value)}
                aria-invalid={err ? true : undefined}
                aria-describedby={err ? "staff-new-password-error" : undefined}
              />
              {err && (
                <p id="staff-new-password-error" role="alert" className="text-sm text-destructive">
                  {err}
                </p>
              )}
            </div>
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" className={BTN_LINE} />}>{t("cancel")}</DialogClose>
              <Button type="submit" className={BTN_MAIN} disabled={pending}>
                {t("passwordSubmit")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={rmFor !== null} onOpenChange={(o) => !o && setRmFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("removeTitle", { name: rmFor?.username ?? "" })}</DialogTitle>
            <DialogDescription>{t("removeBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" className={BTN_LINE} />}>{t("cancel")}</DialogClose>
            <Button type="button" variant="destructive" className={BTN} disabled={pending} onClick={confirmRemove}>
              {t("removeConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
