"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { submitContactAction } from "@/app/(marketing)/actions";
import { CONTACT_LIMITS, type ContactField, type ContactResult } from "@/lib/landing/contact";
import { CTA } from "./styles";

const LABEL = "mb-1.5 block text-[16px] font-semibold";
const FIELD = "min-h-[50px] w-full rounded-xl border-[1.5px] border-[#8c96a8] bg-white px-3.5 py-3 text-[16px] aria-[invalid=true]:border-destructive";
const ERROR = "mt-1 text-[15px] text-destructive";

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

  if (sent) {
    return (
      <p role="status" data-testid="contact-success" className="rounded-xl border-[1.5px] border-brand-navy bg-brand-bg p-6 text-center font-semibold">
        {t("success")}
      </p>
    );
  }

  return (
    <form action={action} className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-[18px]" noValidate data-testid="contact-form">
      {inputFields.map((f) => (
        <div key={f.name} className={f.name === "contact" ? "col-span-full" : undefined}>
          <label htmlFor={`contact-${f.name}`} className={LABEL}>
            {t(`fields.${f.name}`)}
          </label>
          <input
            className={FIELD}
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
            <p id={`contact-${f.name}-error`} role="alert" className={ERROR}>
              {t(`errors.${err.error}`)}
            </p>
          )}
        </div>
      ))}
      <div className="col-span-full">
        <label htmlFor="contact-message" className={LABEL}>
          {t("fields.message")}
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={4}
          maxLength={CONTACT_LIMITS.messageMax}
          required
          defaultValue={kept?.message}
          aria-invalid={err?.field === "message" || undefined}
          aria-describedby={err?.field === "message" ? "contact-message-error" : undefined}
          className={`${FIELD} resize-y`}
        />
        {err?.field === "message" && (
          <p id="contact-message-error" role="alert" className={ERROR}>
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
        <p role="alert" className={`${ERROR} col-span-full`}>
          {t(`errors.${err.error}`)}
        </p>
      )}
      <div className="col-span-full">
        <button type="submit" className={`${CTA} disabled:cursor-default disabled:opacity-60`} disabled={pending}>
          {t("submit")}
        </button>
      </div>
    </form>
  );
}
