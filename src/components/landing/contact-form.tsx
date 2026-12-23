"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { submitContactAction } from "@/app/(marketing)/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CONTACT_LIMITS, type ContactField, type ContactResult } from "@/lib/landing/contact";

const inputFields: { name: Exclude<ContactField, "message">; type: string; autoComplete: string; maxLength: number }[] = [
  { name: "name", type: "text", autoComplete: "name", maxLength: CONTACT_LIMITS.nameMax },
  { name: "venueName", type: "text", autoComplete: "organization", maxLength: CONTACT_LIMITS.venueMax },
  { name: "contact", type: "text", autoComplete: "email", maxLength: CONTACT_LIMITS.contactMax },
];

export function ContactForm() {
  const t = useTranslations("Landing.contact");
  const [state, action, pending] = useActionState<ContactResult | null, FormData>(submitContactAction, null);
  const err = state && !state.ok ? state : null;
  const kept = err?.values;
  const sent = state?.ok === true;

  return (
    <section id="contact" aria-labelledby="contact-title" className="flex justify-center px-4 py-12 sm:px-8">
      <div className="w-full max-w-md">
        <h2 id="contact-title" className="text-center text-xl font-semibold">
          {t("title")}
        </h2>
        <p className="mt-2 text-center text-sm text-muted-foreground">{t("subtitle")}</p>
        {sent ? (
          <p role="status" data-testid="contact-success" className="mt-6 rounded-lg border p-4 text-center font-medium">
            {t("success")}
          </p>
        ) : (
          <form action={action} className="mt-6 flex flex-col gap-4" noValidate data-testid="contact-form">
            {inputFields.map((f) => (
              <div key={f.name} className="flex flex-col gap-1.5">
                <Label htmlFor={`contact-${f.name}`}>{t(`fields.${f.name}`)}</Label>
                <Input
                  className="h-11"
                  id={`contact-${f.name}`}
                  name={f.name}
                  type={f.type}
                  autoComplete={f.autoComplete}
                  maxLength={f.maxLength}
                  required
                  defaultValue={kept?.[f.name]}
                  aria-invalid={err?.field === f.name || undefined}
                  aria-describedby={err?.field === f.name ? `contact-${f.name}-error` : undefined}
                />
                {err?.field === f.name && (
                  <p id={`contact-${f.name}-error`} role="alert" className="text-sm text-destructive">
                    {t(`errors.${err.error}`)}
                  </p>
                )}
              </div>
            ))}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="contact-message">{t("fields.message")}</Label>
              <textarea
                id="contact-message"
                name="message"
                rows={5}
                maxLength={CONTACT_LIMITS.messageMax}
                required
                defaultValue={kept?.message}
                aria-invalid={err?.field === "message" || undefined}
                aria-describedby={err?.field === "message" ? "contact-message-error" : undefined}
                className="min-h-24 w-full rounded-md border bg-transparent px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2"
              />
              {err?.field === "message" && (
                <p id="contact-message-error" role="alert" className="text-sm text-destructive">
                  {t(`errors.${err.error}`)}
                </p>
              )}
            </div>
            {/* Honeypot: ljudi ga ne vide ni ne popunjavaju; botovi obično popune sva polja. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label htmlFor="contact-website">{t("fields.website")}</label>
              <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
            </div>
            {err && !err.field && (
              <p role="alert" className="text-sm text-destructive">
                {t(`errors.${err.error}`)}
              </p>
            )}
            <Button type="submit" size="lg" className="h-11" disabled={pending}>
              {t("submit")}
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}
