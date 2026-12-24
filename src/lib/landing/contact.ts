import * as Sentry from "@sentry/nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { sendContactEmail, type ContactEmailInput, type ContactEmailResult } from "@/lib/email/contact";
import { hitThrottle, type ThrottleRule } from "@/lib/auth/login-throttle";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdminClient = SupabaseClient<any, "public", any>;

/** Ograničenja dužine; ista su i u bazi (CHECK u contact_messages). */
export const CONTACT_LIMITS = { nameMin: 2, nameMax: 100, venueMin: 2, venueMax: 100, contactMax: 254, phoneMin: 5, phoneMax: 30, messageMin: 5, messageMax: 2000 } as const;

/** Najviše 3 poruke po (kontakt + IP), 10 po IP-u i 5 po kontaktu na sat; broji se svaki pokušaj. */
export const CONTACT_RULE: ThrottleRule = { scope: "contact", maxPair: 3, maxIp: 10, maxKey: 5, windowSeconds: 60 * 60 };

const PHONE_RE = /^\+?[0-9 ()/.-]+$/;
const digits = (s: string) => s.replace(/\D/g, "");

/** Zajednička šema za formu i server. Poruke su ključevi prevoda (Landing.contact.errors.*). "contact" je email ILI telefon. */
export const contactSchema = z.object({
  name: z.string().trim().min(CONTACT_LIMITS.nameMin, "nameInvalid").max(CONTACT_LIMITS.nameMax, "nameInvalid"),
  venueName: z.string().trim().min(CONTACT_LIMITS.venueMin, "venueNameInvalid").max(CONTACT_LIMITS.venueMax, "venueNameInvalid"),
  contact: z
    .string()
    .trim()
    .min(1, "contactInvalid")
    .max(CONTACT_LIMITS.contactMax, "contactInvalid")
    .refine((v) => (v.includes("@") ? z.email().safeParse(v).success : PHONE_RE.test(v) && digits(v).length >= CONTACT_LIMITS.phoneMin && v.length <= CONTACT_LIMITS.phoneMax), "contactInvalid"),
  message: z.string().trim().min(CONTACT_LIMITS.messageMin, "messageInvalid").max(CONTACT_LIMITS.messageMax, "messageInvalid"),
});

export const contactFields = ["name", "venueName", "contact", "message"] as const;
export type ContactField = (typeof contactFields)[number];
export type ContactErrorKey = "nameInvalid" | "venueNameInvalid" | "contactInvalid" | "messageInvalid" | "tooManyAttempts" | "generic";
/** Vrijednosti polja koje je posjetilac unio; vraćaju se uz grešku da forma ne izgubi unos (React 19 resetuje formu nakon svake akcije). */
export type ContactValues = Record<ContactField, string>;
export type ContactResult = { ok: true; data: { id: string | null } } | { ok: false; error: ContactErrorKey; field?: ContactField; values?: ContactValues };

/** Validira sirovi unos; vraća prvi problem po polju (redom: name, venueName, contact, message). */
export function validateContact(raw: unknown): { ok: true; data: { name: string; venue_name: string; email: string | null; phone: string | null; message: string } } | { ok: false; error: ContactErrorKey; field: ContactField } {
  const r = contactSchema.safeParse(raw);
  if (!r.success) {
    const byField = new Map<string, ContactErrorKey>();
    for (const i of r.error.issues) {
      const f = String(i.path[0]);
      if (!byField.has(f)) byField.set(f, i.message as ContactErrorKey);
    }
    for (const f of contactFields) {
      const e = byField.get(f);
      if (e) return { ok: false, error: e, field: f };
    }
    return { ok: false, error: "nameInvalid", field: "name" };
  }
  const { name, venueName, contact, message } = r.data;
  const isEmail = contact.includes("@");
  return { ok: true, data: { name, venue_name: venueName, email: isEmail ? contact.toLowerCase() : null, phone: isEmail ? null : contact, message } };
}

/**
 * Prima poruku sa forme: honeypot (popunjeno skriveno polje "website" -> tiho "uspjeh" bez upisa), zod provjera,
 * ograničenje pokušaja (fail-closed) i upis u bazu preko admin klijenta. Slanje emaila (F082) je odvojeno i
 * nikad ne smije uticati na upis. U logove i Sentry ne ide sadržaj poruke ni lični podaci.
 */
export async function submitContact(admin: AdminClient, raw: { name?: unknown; venueName?: unknown; contact?: unknown; message?: unknown; website?: unknown }, ip: string, notify: (m: ContactEmailInput) => Promise<ContactEmailResult | void> = sendContactEmail): Promise<ContactResult> {
  if (typeof raw.website === "string" && raw.website.trim() !== "") return { ok: true, data: { id: null } };
  const v = validateContact({ name: String(raw.name ?? ""), venueName: String(raw.venueName ?? ""), contact: String(raw.contact ?? ""), message: String(raw.message ?? "") });
  if (!v.ok) return v;
  try {
    const key = (v.data.email ?? v.data.phone ?? "").toLowerCase();
    // Provjera i upis pokušaja su jedan atomski korak: paralelna slanja ne mogu preći limit.
    if (await hitThrottle(admin, CONTACT_RULE, key, ip)) return { ok: false, error: "tooManyAttempts" };
    const ins = await admin.from("contact_messages").insert(v.data).select("id").single();
    if (ins.error || !ins.data) {
      Sentry.captureException(new Error(`contact insert failed: ${ins.error?.code ?? "no row"}`));
      return { ok: false, error: "generic" };
    }
    // Email je sporedan: upis je već uspio, pa greška slanja nikad ne mijenja rezultat.
    try {
      const r = await notify(v.data);
      // skipped_test_data je namjerno preskakanje (test pošiljalac), ne kvar isporuke: bez Sentry signala.
      if (r && r.ok === false && r.reason !== "skipped_test_data") {
        // Vidljivo u Sentry-ju da produkcija ne isporučuje mailove; bez ličnih podataka (samo tag razloga).
        Sentry.captureMessage("contact email not delivered", { level: "error", tags: { area: "contact_email", reason: r.reason } });
      }
    } catch {
      Sentry.captureException(new Error("contact notify failed"));
    }
    return { ok: true, data: { id: ins.data.id as string } };
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}
