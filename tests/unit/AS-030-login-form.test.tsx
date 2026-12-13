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
vi.mock("@/../src/app/(auth)/prijava/actions", () => ({ loginAction: vi.fn() }));

import { LoginForm } from "@/app/(auth)/prijava/login-form";

const r = (messages: object, next?: string) =>
  render(
    <NextIntlClientProvider locale="sr-Latn" messages={messages}>
      <LoginForm next={next} />
    </NextIntlClientProvider>,
  );

describe("prijava: forma", () => {
  afterEach(cleanup);
  it("test_AS_030_single_identifier_field_plus_password_with_labels", () => {
    state.value = null;
    const { container } = r(sr);
    expect(Array.from(container.querySelectorAll("input:not([type=hidden])")).map((i) => (i as HTMLInputElement).name)).toEqual(["identifier", "password"]);
    expect(screen.getByLabelText("Korisničko ime ili email")).toBeTruthy();
    expect(screen.getByLabelText("Lozinka")).toBeTruthy();
  });
  it("test_AS_030_next_is_carried_as_hidden_field", () => {
    state.value = null;
    const { container } = r(sr, "/panel/menu");
    expect((container.querySelector("input[name=next]") as HTMLInputElement).value).toBe("/panel/menu");
  });
  it("test_AS_032_shows_generic_error_in_both_languages", () => {
    state.value = { ok: false, error: "invalidCredentials" };
    r(sr);
    expect(screen.getByRole("alert").textContent).toBe("Pogrešno korisničko ime/email ili lozinka");
    cleanup();
    r(en);
    expect(screen.getByRole("alert").textContent).toBe("Wrong username/email or password");
  });
  it("test_AS_032_shows_too_many_attempts_message", () => {
    state.value = { ok: false, error: "tooManyAttempts" };
    r(sr);
    expect(screen.getByRole("alert").textContent).toBe("Previše pokušaja, pokušajte kasnije");
  });
});
