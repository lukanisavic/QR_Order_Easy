// F063: forma za dodavanje zaposlenog (samo korisničko ime i lozinka).
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";
import { StaffForm } from "@/components/panel/staff-form";
import type { StaffResult } from "@/lib/auth/staff";

const wrap = (action: (p: StaffResult | null, f: FormData) => Promise<StaffResult>, messages: object = sr) =>
  render(
    <NextIntlClientProvider locale="sr" messages={messages}>
      <StaffForm action={action} />
    </NextIntlClientProvider>,
  );

afterEach(cleanup);
describe("F063 StaffForm", () => {
  it("test_AS_143_form_has_only_username_and_password_and_no_email_field", () => {
    wrap(vi.fn());
    expect(screen.getByLabelText("Korisničko ime")).toBeInTheDocument();
    expect(screen.getByLabelText("Lozinka")).toHaveAttribute("type", "password");
    expect(screen.queryByLabelText(/email/i)).toBeNull();
    expect(document.querySelectorAll("input")).toHaveLength(2);
  });
  it("test_AS_144_taken_name_shows_message_next_to_the_field", async () => {
    const action = vi.fn(async () => ({ ok: false, error: "usernameTaken", field: "username" }) as StaffResult);
    wrap(action);
    fireEvent.change(screen.getByLabelText("Korisničko ime"), { target: { value: "zauzeto" } });
    fireEvent.change(screen.getByLabelText("Lozinka"), { target: { value: "Lozinka-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Dodaj zaposlenog" }));
    expect(await screen.findByText("Korisničko ime je već zauzeto.")).toBeInTheDocument();
    expect(screen.getByLabelText("Korisničko ime")).toHaveAttribute("aria-invalid", "true");
  });
  it("test_AS_143_generic_error_and_success_messages", async () => {
    const action = vi.fn<(p: StaffResult | null, f: FormData) => Promise<StaffResult>>().mockResolvedValueOnce({ ok: false, error: "forbidden" }).mockResolvedValueOnce({ ok: true, data: { userId: "u" } });
    wrap(action);
    fireEvent.click(screen.getByRole("button", { name: "Dodaj zaposlenog" }));
    expect(await screen.findByTestId("staff-error")).toHaveTextContent("Nemate dozvolu");
    fireEvent.click(screen.getByRole("button", { name: "Dodaj zaposlenog" }));
    await waitFor(() => expect(screen.getByTestId("staff-added")).toBeInTheDocument());
    expect(screen.getByLabelText("Korisničko ime")).toHaveValue("");
  });
  it("test_AS_143_en_and_sr_have_same_keys", () => {
    const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v as object, `${p}${k}.`) : [`${p}${k}`]));
    expect(keys((en as Record<string, object>).PanelStaff).sort()).toEqual(keys((sr as Record<string, object>).PanelStaff).sort());
  });
});
