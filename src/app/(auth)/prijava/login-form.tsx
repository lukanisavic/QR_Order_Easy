"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { BTN_MAIN, FIELD } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { LoginResult } from "@/lib/auth/login";
import { loginAction } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const t = useTranslations("Login");
  const [state, action, pending] = useActionState<LoginResult | null, FormData>(loginAction, null);
  const err = state && !state.ok ? state : null;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <div className="flex flex-col gap-1.5">
        <Label className="text-base font-semibold" htmlFor="identifier">{t("identifier")}</Label>
        <Input className={FIELD} id="identifier" name="identifier" type="text" autoComplete="username" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label className="text-base font-semibold" htmlFor="password">{t("password")}</Label>
        <Input className={FIELD} id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {err && (
        <p role="alert" className="text-base text-destructive">
          {t(`errors.${err.error}`)}
        </p>
      )}
      <Button type="submit" className={BTN_MAIN} disabled={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
