// F064: lista zaposlenih sa akcijama nova lozinka i uklanjanje (dijalog potvrde).
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
import { StaffList } from "@/components/panel/staff-list";
import type { StaffManageResult } from "@/lib/auth/staff";

const staff = [{ id: "1", username: "ana" }, { id: "2", username: "ivo" }];
const ok = async (): Promise<StaffManageResult> => ({ ok: true });
const show = (setPassword = vi.fn(ok), remove = vi.fn(ok)) => {
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <StaffList staff={staff} setPassword={setPassword} remove={remove} />
    </NextIntlClientProvider>,
  );
  return { setPassword, remove };
};
afterEach(() => {
  cleanup();
  toast.success.mockClear();
  toast.error.mockClear();
  toast.warning.mockClear();
});

describe("F064 StaffList", () => {
  it("test_AS_145_shows_every_staff_member_with_actions", () => {
    show();
    expect(screen.getAllByTestId("staff-row")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Nova lozinka" })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Ukloni" })).toHaveLength(2);
  });
  it("test_AS_146_new_password_is_sent_for_the_chosen_staff_member", async () => {
    const { setPassword } = show();
    fireEvent.click(screen.getAllByRole("button", { name: "Nova lozinka" })[1]);
    fireEvent.change(await screen.findByLabelText("Nova lozinka"), { target: { value: "Nova-lozinka-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj lozinku" }));
    await waitFor(() => expect(setPassword).toHaveBeenCalledWith("2", "Nova-lozinka-1"));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(sr.PanelStaff.passwordSaved));
  });
  it("test_AS_146_password_changed_but_sessions_not_revoked_shows_warning_and_closes_dialog", async () => {
    const { setPassword } = show(vi.fn(async (): Promise<StaffManageResult> => ({ ok: true, warning: "sessionsNotRevoked" })));
    fireEvent.click(screen.getAllByRole("button", { name: "Nova lozinka" })[0]);
    fireEvent.change(await screen.findByLabelText("Nova lozinka"), { target: { value: "Nova-lozinka-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj lozinku" }));
    await waitFor(() => expect(setPassword).toHaveBeenCalled());
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith(sr.PanelStaff.passwordSavedNotRevoked));
    expect(toast.success).not.toHaveBeenCalled();
  });
  it("test_AS_146_validation_error_is_shown_next_to_the_field_and_dialog_stays_open", async () => {
    show(vi.fn(async (): Promise<StaffManageResult> => ({ ok: false, error: "passwordShort", field: "password" })));
    fireEvent.click(screen.getAllByRole("button", { name: "Nova lozinka" })[0]);
    fireEvent.change(await screen.findByLabelText("Nova lozinka"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj lozinku" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(sr.PanelStaff.errors.passwordShort);
    expect(screen.getByLabelText("Nova lozinka")).toBeInTheDocument();
  });
  it("test_AS_146_network_failure_shows_generic_error", async () => {
    show(vi.fn(async () => { throw new Error("net"); }));
    fireEvent.click(screen.getAllByRole("button", { name: "Nova lozinka" })[0]);
    fireEvent.change(await screen.findByLabelText("Nova lozinka"), { target: { value: "Nova-lozinka-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj lozinku" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(sr.PanelStaff.errors.generic);
  });
  it("test_AS_147_removal_needs_confirmation_and_cancel_does_nothing", async () => {
    const { remove } = show();
    fireEvent.click(screen.getAllByRole("button", { name: "Ukloni" })[0]);
    expect(await screen.findByText("Ukloniti zaposlenog ana?")).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Odustani" }));
    await waitFor(() => expect(screen.queryByText("Ukloniti zaposlenog ana?")).toBeNull());
    expect(remove).not.toHaveBeenCalled();
  });
  it("test_AS_147_confirmed_removal_calls_action_with_id_and_toasts", async () => {
    const { remove } = show();
    fireEvent.click(screen.getAllByRole("button", { name: "Ukloni" })[1]);
    fireEvent.click(await screen.findByRole("button", { name: "Ukloni zaposlenog" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("2"));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(sr.PanelStaff.removed));
  });
  it("test_AS_147_failed_or_throwing_removal_shows_error_toast", async () => {
    show(undefined, vi.fn(async (): Promise<StaffManageResult> => { throw new Error("net"); }));
    fireEvent.click(screen.getAllByRole("button", { name: "Ukloni" })[0]);
    fireEvent.click(await screen.findByRole("button", { name: "Ukloni zaposlenog" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(sr.PanelStaff.errors.generic));
  });
});
