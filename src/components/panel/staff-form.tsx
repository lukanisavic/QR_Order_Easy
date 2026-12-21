"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { StaffField, StaffResult } from "@/lib/auth/staff";

const fields: { name: StaffField; type: string; autoComplete: string }[] = [
  { name: "username", type: "text", autoComplete: "off" },
  { name: "password", type: "password", autoComplete: "new-password" },
];

export function StaffForm({ action }: { action: (prev: StaffResult | null, fd: FormData) => Promise<StaffResult> }) {
  const t = useTranslations("PanelStaff");
  const [state, formAction, pending] = useActionState<StaffResult | null, FormData>(action, null);
  const err = state && !state.ok ? state : null;
  return (
    <form key={state?.ok ? JSON.stringify(state.data) : "form"} action={formAction} className="flex flex-col gap-3 rounded-lg border p-3 sm:max-w-md" noValidate data-testid="staff-form">
      <h2 className="text-lg font-medium">{t("addTitle")}</h2>
      {fields.map((f) => (
        <div key={f.name} className="flex flex-col gap-1.5">
          <Label htmlFor={`staff-${f.name}`}>{t(`fields.${f.name}`)}</Label>
          <Input
            id={`staff-${f.name}`}
            name={f.name}
            type={f.type}
            autoComplete={f.autoComplete}
            required
            aria-invalid={err?.field === f.name || undefined}
            aria-describedby={err?.field === f.name ? `staff-${f.name}-error` : undefined}
          />
          {err?.field === f.name && (
            <p id={`staff-${f.name}-error`} role="alert" className="text-sm text-destructive">
              {t(`errors.${err.error}`)}
            </p>
          )}
        </div>
      ))}
      {err && !err.field && (
        <p role="alert" className="text-sm text-destructive" data-testid="staff-error">
          {t(`errors.${err.error}`)}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="text-sm" data-testid="staff-added">
          {t("added")}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
