import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => (sr.Register as unknown as Record<string, string>)[key],
}));
vi.mock("@/app/(auth)/registracija/register-form", () => ({ RegisterForm: () => <form data-testid="form" /> }));

import RegistracijaPage, { generateMetadata } from "@/app/(auth)/registracija/page";

describe("registracija: stranice", () => {
  afterEach(cleanup);
  it("test_AS_024_registration_page_renders_title_and_form", async () => {
    render(await RegistracijaPage());
    expect(screen.getByText("Registracija vlasnika")).toBeInTheDocument();
    expect(screen.getByTestId("form")).toBeInTheDocument();
    expect(await generateMetadata()).toEqual({ title: "Registracija vlasnika" });
  });
  it("test_AS_024_registration_page_links_to_prijava", async () => {
    render(await RegistracijaPage());
    expect(screen.getByRole("link", { name: sr.Register.loginLink })).toHaveAttribute("href", "/prijava");
  });
});
