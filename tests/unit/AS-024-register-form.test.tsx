import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

const state = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("react", async (orig) => {
  const actual = await orig<typeof import("react")>();
  return { ...actual, useActionState: (fn: unknown) => [state.value, fn, false] };
});
vi.mock("@/../src/app/(auth)/registracija/actions", () => ({ registerOwnerAction: vi.fn() }));

import { RegisterForm } from "@/app/(auth)/registracija/register-form";

function renderForm(messages: object = sr, locale = "sr-Latn") {
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <RegisterForm />
    </NextIntlClientProvider>,
  );
}

describe("registracija: forma", () => {
  afterEach(cleanup);
  it("test_AS_024_form_has_exactly_username_email_password_venue_name", () => {
    state.value = null;
    const { container } = renderForm();
    const inputs = Array.from(container.querySelectorAll("input"));
    expect(inputs.map((i) => i.name)).toEqual(["username", "email", "password", "venueName"]);
    expect(screen.getByLabelText("Korisničko ime")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Lozinka")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Naziv lokala")).toBeInTheDocument();
    expect(container.querySelectorAll("select,textarea")).toHaveLength(0);
  });
  it("test_AS_024_form_texts_exist_in_english", () => {
    state.value = null;
    renderForm(en, "en");
    expect(screen.getByLabelText("Venue name")).toBeInTheDocument();
  });
  it("test_AS_027_field_error_message_is_shown_next_to_password", () => {
    state.value = { ok: false, error: "passwordShort", field: "password" };
    renderForm();
    expect(screen.getByRole("alert")).toHaveTextContent("najmanje 8 znakova");
    expect(screen.getByLabelText("Lozinka")).toHaveAttribute("aria-invalid", "true");
  });
  it("test_AS_025_taken_username_message_and_AS_026_taken_email_message", () => {
    state.value = { ok: false, error: "usernameTaken", field: "username" };
    const a = renderForm();
    expect(within(a.container).getByRole("alert")).toHaveTextContent("već zauzeto");
    a.unmount();
    state.value = { ok: false, error: "emailTaken", field: "email" };
    renderForm();
    expect(screen.getByRole("alert")).toHaveTextContent("već postoji");
  });
  it("test_AS_024_generic_error_without_field_is_shown", () => {
    state.value = { ok: false, error: "generic" };
    renderForm();
    expect(screen.getByRole("alert")).toHaveTextContent("greške");
  });
});
