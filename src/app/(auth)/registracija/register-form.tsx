"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RegisterField, RegisterResult } from "@/lib/auth/register-schema";
import { registerOwnerAction } from "./actions";

const fields: { name: RegisterField; type: string; autoComplete: string }[] = [
  { name: "username", type: "text", autoComplete: "username" },
  { name: "email", type: "email", autoComplete: "email" },
  { name: "password", type: "password", autoComplete: "new-password" },
  { name: "venueName", type: "text", autoComplete: "organization" },
];

export function RegisterForm() {
  const t = useTranslations("Register");
  const [state, action, pending] = useActionState<RegisterResult | null, FormData>(registerOwnerAction, null);
  const err = state && !state.ok ? state : null;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {fields.map((f) => (
        <div key={f.name} className="flex flex-col gap-1.5">
          <Label htmlFor={f.name}>{t(`fields.${f.name}`)}</Label>
          <Input
            id={f.name}
            name={f.name}
            type={f.type}
            autoComplete={f.autoComplete}
            required
            aria-invalid={err?.field === f.name || undefined}
            aria-describedby={err?.field === f.name ? `${f.name}-error` : undefined}
          />
          {err?.field === f.name && (
            <p id={`${f.name}-error`} role="alert" className="text-sm text-destructive">
              {t(`errors.${err.error}`)}
            </p>
          )}
        </div>
      ))}
      {err && !err.field && (
        <p role="alert" className="text-sm text-destructive">
          {t(`errors.${err.error}`)}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
