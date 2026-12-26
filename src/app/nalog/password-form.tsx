"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { BTN_MAIN, FIELD } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ChangePasswordField, ChangePasswordResult } from "@/lib/auth/change-password";
import { changePasswordAction } from "./actions";

const FIELDS: { name: ChangePasswordField; label: "current" | "next" | "confirm"; autoComplete: string }[] = [
  { name: "currentPassword", label: "current", autoComplete: "current-password" },
  { name: "newPassword", label: "next", autoComplete: "new-password" },
  { name: "confirmPassword", label: "confirm", autoComplete: "new-password" },
];

export function PasswordForm() {
  const t = useTranslations("Account");
  const [state, action, pending] = useActionState<ChangePasswordResult | null, FormData>(changePasswordAction, null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(t(state.sessionsKept ? "successSessionsKept" : "success"));
      formRef.current?.reset();
    } else if (!state.field) {
      toast.error(t(`errors.${state.error}`));
    }
  }, [state, t]);
  const err = state && !state.ok ? state : null;
  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4" noValidate>
      {FIELDS.map((f) => (
        <div key={f.name} className="flex flex-col gap-1.5">
          <Label className="text-base font-semibold" htmlFor={f.name}>{t(f.label)}</Label>
          <Input
            className={FIELD}
            id={f.name}
            name={f.name}
            type="password"
            autoComplete={f.autoComplete}
            required
            aria-invalid={err?.field === f.name || undefined}
          />
          {err?.field === f.name && (
            <p role="alert" className="text-base text-destructive">
              {t(`errors.${err.error}`)}
            </p>
          )}
        </div>
      ))}
      <Button type="submit" className={BTN_MAIN} disabled={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
