"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CreateVenueResult } from "@/lib/admin/create-venue";
import type { RegisterField } from "@/lib/auth/register-schema";

const fields: { name: RegisterField; type: string; autoComplete: string }[] = [
  { name: "venueName", type: "text", autoComplete: "off" },
  { name: "username", type: "text", autoComplete: "off" },
  { name: "email", type: "email", autoComplete: "off" },
  { name: "password", type: "password", autoComplete: "new-password" },
];

export type CreateVenueFn = (prev: CreateVenueResult | null, fd: FormData) => Promise<CreateVenueResult>;

export function CreateVenueForm({ create }: { create: CreateVenueFn }) {
  const t = useTranslations("AdminCreateVenue");
  const [state, action, pending] = useActionState<CreateVenueResult | null, FormData>(create, null);
  const err = state && !state.ok ? state : null;

  useEffect(() => {
    if (state?.ok) toast.success(t("success"));
    else if (state && !state.field) toast.error(t(`errors.${state.error}`));
  }, [state, t]);

  return (
    <form action={action} className="flex w-full max-w-md flex-col gap-4" noValidate data-testid="create-venue-form">
      {state?.ok && (
        <p role="status" data-testid="create-venue-success">
          {t("success")}
        </p>
      )}
      {fields.map((f) => (
        <div key={f.name} className="flex flex-col gap-1.5">
          <Label htmlFor={f.name}>{t(`fields.${f.name}`)}</Label>
          <Input
            id={f.name}
            name={f.name}
            type={f.type}
            autoComplete={f.autoComplete}
            required
            key={state?.ok ? "done" : f.name}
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
