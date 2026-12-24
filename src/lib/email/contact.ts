import * as Sentry from "@sentry/nextjs";
import { Resend } from "resend";
import { isTestContactMessage } from "../../../scripts/test-data-rules.mjs";

export type ContactEmailInput = { name: string; venue_name?: string | null; email: string | null; phone: string | null; message: string };
type Sender = { emails: { send: (p: { from: string; to: string; subject: string; text: string; replyTo?: string }) => Promise<{ data: unknown; error: { name?: string; message?: string } | null }> } };
export type ContactEmailResult = { ok: true } | { ok: false; reason: "not_configured" | "send_failed" | "timeout" | "skipped_test_data" };

/** Najduže čekanje na Resend; hang ne smije pretvoriti već upisanu poruku u grešku za posjetioca. */
export const CONTACT_EMAIL_TIMEOUT_MS = 5000;

/** Tekst emaila (srpski; email ide platformi, ne posjetiocu). */
export function buildContactEmail(m: ContactEmailInput) {
  const text = [`Ime: ${m.name}`, `Naziv lokala: ${m.venue_name ?? "-"}`, `Email: ${m.email ?? "-"}`, `Telefon: ${m.phone ?? "-"}`, "", m.message].join("\n");
  return { subject: `Nova kontakt poruka: ${m.name}`.replace(/[\r\n]+/g, " ").slice(0, 150), text };
}

/**
 * Šalje kontakt poruku na adresu platforme (CONTACT_TO_EMAIL) preko Resend-a. Nikad ne baca izuzetak:
 * neuspjeh ide u Sentry (bez ličnih podataka) i vraća { ok: false }; poruka je već u bazi.
 * Bez ubrizganog klijenta, u testovima (VITEST) se ništa ne šalje.
 */
export async function sendContactEmail(m: ContactEmailInput, client?: Sender): Promise<ContactEmailResult> {
  try {
    // F184: poruka test pošiljaoca (test-...@example.invalid) se nikad ne šalje na pravi inbox, čak ni sa pravim ključem; bez Sentry signala.
    if (isTestContactMessage({ email: m.email, name: m.name })) return { ok: false, reason: "skipped_test_data" };
    const to = process.env.CONTACT_TO_EMAIL;
    const from = process.env.CONTACT_FROM_EMAIL;
    const key = process.env.RESEND_API_KEY;
    if (!to || !from || (!client && (!key || process.env.VITEST))) return { ok: false, reason: "not_configured" };
    const sender: Sender = client ?? (new Resend(key) as unknown as Sender);
    const { subject, text } = buildContactEmail(m);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("timeout")), CONTACT_EMAIL_TIMEOUT_MS);
    });
    let res;
    try {
      res = await Promise.race([sender.emails.send({ from, to, subject, text, ...(m.email ? { replyTo: m.email } : {}) }), timeout]);
    } finally {
      clearTimeout(timer);
    }
    if (res.error) {
      Sentry.captureException(new Error(`contact email failed: ${res.error.name ?? "unknown"}`));
      return { ok: false, reason: "send_failed" };
    }
    return { ok: true };
  } catch (e) {
    // Istek čekanja je poseban razlog (u Sentry-ju se razlikuje od greške mreže/klijenta); poruka izuzetka se ne šalje (lični podaci).
    if (e instanceof Error && e.message === "timeout") {
      Sentry.captureException(new Error("contact email failed: timeout"));
      return { ok: false, reason: "timeout" };
    }
    Sentry.captureException(new Error("contact email failed: exception"));
    return { ok: false, reason: "send_failed" };
  }
}
