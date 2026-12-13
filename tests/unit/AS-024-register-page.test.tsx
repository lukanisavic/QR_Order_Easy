import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => (sr.Register as unknown as Record<string, string>)[key],
}));
vi.mock("@/app/(auth)/registracija/register-form", () => ({ RegisterForm: () => <form data-testid="form" /> }));

import RegistracijaPage, { generateMetadata } from "@/app/(auth)/registracija/page";
import NaCekanjuPage from "@/app/na-cekanju/page";

describe("registracija: stranice", () => {
  it("test_AS_024_registration_page_renders_title_and_form", async () => {
    render(await RegistracijaPage());
    expect(screen.getByText("Registracija vlasnika")).toBeInTheDocument();
    expect(screen.getByTestId("form")).toBeInTheDocument();
    expect(await generateMetadata()).toEqual({ title: "Registracija vlasnika" });
  });
  it("test_AS_028_pending_page_renders_after_registration", async () => {
    render(await NaCekanjuPage());
    expect(screen.getByRole("heading")).toHaveTextContent("čeka odobrenje");
  });
});
