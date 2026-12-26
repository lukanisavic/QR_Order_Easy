"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { BTN_LINE, BTN_MAIN, CARD, FIELD } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ResetOwnerPasswordResult } from "@/lib/admin/reset-owner-password";
import { reportFailure } from "@/lib/report-failure-client";

export type ResetFn = (input: { venueId: string; newPassword: string; confirmPassword: string }) => Promise<ResetOwnerPasswordResult>;

export function ResetPasswordForm({ venueId, venueName, reset }: { venueId: string; venueName: string; reset: ResetFn }) {
  const t = useTranslations("AdminResetPassword");
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [err, setErr] = useState<Extract<ResetOwnerPasswordResult, { ok: false }> | null>(null);
  const [done, setDone] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setDone(false);
    if (newPassword.length < 8) return setErr({ ok: false, error: "passwordShort", field: "newPassword" });
    if (newPassword !== confirmPassword) return setErr({ ok: false, error: "mismatch", field: "confirmPassword" });
    setErr(null);
    setOpen(true);
  };

  const confirm = () =>
    start(async () => {
      let r: ResetOwnerPasswordResult;
      try {
        r = await reset({ venueId, newPassword, confirmPassword });
      } catch (e) {
        reportFailure("admin: action call failed", e);
        r = { ok: false, error: "generic" };
      }
      setOpen(false);
      if (r.ok) {
        setErr(null);
        setDone(true);
        setNewPassword("");
        setConfirmPassword("");
        toast.success(t("success"));
      } else {
        setErr(r);
        if (!r.field) toast.error(t(`errors.${r.error}`));
      }
    });

  const field = (name: "newPassword" | "confirmPassword", value: string, set: (v: string) => void) => (
    <div className="flex flex-col gap-1.5">
      <Label className="text-base font-semibold" htmlFor={name}>{t(`fields.${name}`)}</Label>
      <Input
        className={FIELD}
        id={name}
        name={name}
        type="password"
        autoComplete="new-password"
        required
        value={value}
        onChange={(e) => set(e.target.value)}
        aria-invalid={err?.field === name || undefined}
        aria-describedby={err?.field === name ? `${name}-error` : undefined}
      />
      {err?.field === name && (
        <p id={`${name}-error`} role="alert" className="text-base text-destructive">
          {t(`errors.${err.error}`)}
        </p>
      )}
    </div>
  );

  return (
    <form onSubmit={submit} className={`${CARD} flex w-full max-w-md flex-col gap-4 p-5`} noValidate data-testid="reset-password-form">
      {done && (
        <p role="status" className="rounded-xl bg-accent px-4 py-3 text-accent-foreground" data-testid="reset-password-success">
          {t("success")}
        </p>
      )}
      {field("newPassword", newPassword, setNewPassword)}
      {field("confirmPassword", confirmPassword, setConfirmPassword)}
      {err && !err.field && (
        <p role="alert" className="text-base text-destructive">
          {t(`errors.${err.error}`)}
        </p>
      )}
      <Button type="submit" className={BTN_MAIN} disabled={pending}>
        {t("submit")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("confirmTitle")}</DialogTitle>
            <DialogDescription>{t("confirmBody", { name: venueName })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" className={BTN_LINE} />}>{t("cancel")}</DialogClose>
            <Button type="button" className={BTN_MAIN} disabled={pending} onClick={confirm}>
              {t("confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
