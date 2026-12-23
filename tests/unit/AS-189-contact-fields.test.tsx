// F105 (AS-189): kontakt forma ima polja: ime, naziv lokala, telefon ili email, i poruka (forma, zod, email, admin lista).
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";
import { buildContactEmail } from "@/lib/email/contact";
import { validateContact } from "@/lib/landing/contact";

vi.mock("react", async (orig) => {
  const actual = await orig<typeof import("react")>();
  return { ...actual, useActionState: (fn: unknown) => [null, fn, false] };
});
vi.mock("@/app/(marketing)/actions", () => ({ submitContactAction: vi.fn() }));
import { ContactForm } from "@/components/landing/contact-form";

afterEach(cleanup);
const good = { name: "Ana", venueName: "Kafić Ana", contact: "ana@example.invalid", message: "Zanima me aplikacija." };

describe("AS-189 polja kontakt forme", () => {
  it("test_AS_189_form_shows_name_venue_contact_and_message_fields_in_sr_and_en", () => {
    for (const [msgs, locale, labels] of [
      [sr, "sr-Latn", ["Ime", "Naziv lokala", "Email ili telefon", "Poruka"]],
      [en, "en", ["Name", "Venue name", "Email or phone", "Message"]],
    ] as const) {
      const { unmount } = render(
        <NextIntlClientProvider locale={locale} messages={msgs}>
          <ContactForm />
        </NextIntlClientProvider>,
      );
      for (const l of labels) expect(screen.getByLabelText(l)).toBeInTheDocument();
      unmount();
    }
  });
  it("test_AS_189_valid_input_maps_venue_and_email_or_phone", () => {
    expect(validateContact(good)).toEqual({ ok: true, data: { name: "Ana", venue_name: "Kafić Ana", email: "ana@example.invalid", phone: null, message: good.message } });
    expect(validateContact({ ...good, contact: "+382 67 123 456" })).toMatchObject({ ok: true, data: { email: null, phone: "+382 67 123 456" } });
  });
  it.each(["", "  ", "A", "V".repeat(101)])("test_AS_189_invalid_venue_name_%j_is_rejected", (venueName) => {
    expect(validateContact({ ...good, venueName })).toEqual({ ok: false, error: "venueNameInvalid", field: "venueName" });
    expect(validateContact({ ...good, venueName: undefined })).toMatchObject({ ok: false, field: "venueName" });
  });
  it("test_AS_189_email_text_contains_venue_name", () => {
    const { text } = buildContactEmail({ name: "Ana", venue_name: "Kafić Ana", email: "a@b.co", phone: null, message: "Zdravo" });
    expect(text).toContain("Naziv lokala: Kafić Ana");
  });
  it("test_AS_189_email_text_handles_legacy_message_without_venue", () => {
    expect(buildContactEmail({ name: "Ana", venue_name: null, email: "a@b.co", phone: null, message: "Zdravo" }).text).toContain("Naziv lokala: -");
  });
});
