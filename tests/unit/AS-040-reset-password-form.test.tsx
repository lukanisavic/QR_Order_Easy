import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { ResetPasswordForm } from "@/app/admin/lokali/[id]/lozinka/reset-password-form";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const wrap = (reset: never) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <ResetPasswordForm venueId="v1" venueName="Kafe" reset={reset} />
    </NextIntlClientProvider>,
  );
const fill = (a: string, b: string) => {
  fireEvent.change(screen.getByLabelText("Nova lozinka"), { target: { value: a } });
  fireEvent.change(screen.getByLabelText("Ponovite novu lozinku"), { target: { value: b } });
  fireEvent.click(screen.getByRole("button", { name: "Postavi lozinku" }));
};

afterEach(cleanup);
describe("ResetPasswordForm", () => {
  it("test_AS_040_form_confirms_then_sets_password_and_shows_success", async () => {
    const reset = vi.fn().mockResolvedValue({ ok: true });
    wrap(reset as never);
    fill("NovaLozinka-1", "NovaLozinka-1");
    expect(reset).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Da, postavi" }));
    await waitFor(() => expect(screen.getByTestId("reset-password-success")).toBeTruthy());
    expect(reset).toHaveBeenCalledWith({ venueId: "v1", newPassword: "NovaLozinka-1", confirmPassword: "NovaLozinka-1" });
  });
  it("test_AS_040_failure_mismatch_and_short_shown_without_calling_server", async () => {
    const reset = vi.fn();
    wrap(reset as never);
    fill("NovaLozinka-1", "Drugo-12345");
    expect(screen.getByRole("alert").textContent).toBe("Lozinke se ne podudaraju.");
    fill("kratko", "kratko");
    expect(screen.getByRole("alert").textContent).toBe("Lozinka mora imati najmanje 8 znakova.");
    expect(reset).not.toHaveBeenCalled();
  });
  it("test_AS_040_failure_server_and_network_errors_shown", async () => {
    const reset = vi.fn().mockRejectedValue(new Error("net"));
    wrap(reset as never);
    fill("NovaLozinka-1", "NovaLozinka-1");
    fireEvent.click(await screen.findByRole("button", { name: "Da, postavi" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Došlo je do greške. Pokušajte ponovo."));
    expect(screen.queryByTestId("reset-password-success")).toBeNull();
  });
});
