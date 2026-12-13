import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { CreateVenueForm } from "@/app/admin/lokali/novi/create-venue-form";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const wrap = (create: never) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <CreateVenueForm create={create} />
    </NextIntlClientProvider>,
  );

afterEach(cleanup);
describe("CreateVenueForm", () => {
  it("test_AS_050_form_has_four_labelled_fields_and_shows_success", async () => {
    const create = vi.fn().mockResolvedValue({ ok: true, data: { userId: "u", venueId: "v" } });
    wrap(create as never);
    for (const l of ["Naziv lokala", "Korisničko ime vlasnika", "Email vlasnika", "Lozinka vlasnika"]) expect(screen.getByLabelText(l)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kreiraj lokal" }));
    await waitFor(() => expect(screen.getByTestId("create-venue-success")).toBeTruthy());
  });
  it("test_AS_050_failure_field_error_shown_next_to_field", async () => {
    const create = vi.fn().mockResolvedValue({ ok: false, error: "usernameTaken", field: "username" });
    wrap(create as never);
    fireEvent.click(screen.getByRole("button", { name: "Kreiraj lokal" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Korisničko ime je već zauzeto."));
  });
});
