// F081: kontakt forma (prikaz): potvrda, greška uz polje, sr/en tekstovi, honeypot.
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

const state = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("react", async (orig) => {
  const actual = await orig<typeof import("react")>();
  return { ...actual, useActionState: (fn: unknown) => [state.value, fn, false] };
});
vi.mock("@/app/(marketing)/actions", () => ({ submitContactAction: vi.fn() }));

import { ContactForm } from "@/components/landing/contact-form";

function renderForm(messages: object = sr, locale = "sr-Latn") {
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <ContactForm />
    </NextIntlClientProvider>,
  );
}

describe("kontakt forma: prikaz", () => {
  afterEach(cleanup);
  it("test_AS_013_form_has_name_contact_message_and_hidden_honeypot", () => {
    state.value = null;
    const { container } = renderForm();
    expect(screen.getByLabelText("Ime")).toBeInTheDocument();
    expect(screen.getByLabelText("Naziv lokala")).toBeInTheDocument();
    expect(screen.getByLabelText("Email ili telefon")).toBeInTheDocument();
    expect(screen.getByLabelText("Poruka")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pošalji poruku" })).toBeInTheDocument();
    const names = Array.from(container.querySelectorAll("input,textarea")).map((e) => (e as HTMLInputElement).name);
    expect(names).toEqual(["name", "venueName", "contact", "message", "website"]);
    const trap = container.querySelector('input[name="website"]') as HTMLInputElement;
    expect(trap.tabIndex).toBe(-1);
    expect(trap.closest('[aria-hidden="true"]')).not.toBeNull();
  });
  it("test_AS_013_success_shows_confirmation_message_instead_of_form", () => {
    state.value = { ok: true, data: { id: "x" } };
    renderForm();
    expect(screen.getByRole("status")).toHaveTextContent("Hvala! Vaša poruka je poslata");
    expect(screen.queryByRole("button", { name: "Pošalji poruku" })).toBeNull();
  });
  it("test_AS_013_confirmation_exists_in_english", () => {
    state.value = { ok: true, data: { id: "x" } };
    renderForm(en, "en");
    expect(screen.getByRole("status")).toHaveTextContent("Your message was sent");
  });
  it.each([
    ["name", "nameInvalid", "Ime", "Unesite ime"],
    ["venueName", "venueNameInvalid", "Naziv lokala", "Unesite naziv lokala"],
    ["contact", "contactInvalid", "Email ili telefon", "ispravan email"],
    ["message", "messageInvalid", "Poruka", "Unesite poruku"],
  ])("test_AS_014_error_is_shown_next_to_%s_field", (field, error, label, text) => {
    state.value = { ok: false, error, field };
    renderForm();
    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent(text);
    const input = screen.getByLabelText(label);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input.getAttribute("aria-describedby")).toBe(alerts[0].id);
    expect(screen.queryByTestId("contact-success")).toBeNull();
  });
  it("test_AS_014_error_texts_exist_in_english", () => {
    state.value = { ok: false, error: "contactInvalid", field: "contact" };
    renderForm(en, "en");
    expect(screen.getByRole("alert")).toHaveTextContent("valid email or phone");
  });
  it("test_AS_014_inputs_keep_typed_values_from_error_state", () => {
    state.value = { ok: false, error: "nameInvalid", field: "name", values: { name: "", venueName: "Bar Ana", contact: "a@b.co", message: "zdravo svima" } };
    renderForm();
    expect(screen.getByLabelText("Naziv lokala")).toHaveValue("Bar Ana");
    expect(screen.getByLabelText("Email ili telefon")).toHaveValue("a@b.co");
    expect(screen.getByLabelText("Poruka")).toHaveValue("zdravo svima");
  });
  it("test_AS_014_error_without_field_is_shown_as_general_alert", () => {
    state.value = { ok: false, error: "tooManyAttempts" };
    renderForm();
    expect(screen.getByRole("alert")).toHaveTextContent("Previše pokušaja");
  });
});
