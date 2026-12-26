import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({ action: vi.fn(), toastOk: vi.fn(), toastErr: vi.fn(), access: { value: { kind: "allowed", role: "owner" } as { kind: string; role?: string } } }));
vi.mock("@/app/nalog/actions", () => ({ changePasswordAction: m.action }));
vi.mock("sonner", () => ({ toast: { success: m.toastOk, error: m.toastErr }, Toaster: () => null }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) }));
vi.mock("next/navigation", () => ({
  // F218: osoblje na /nalog dobija okvir panela (navigacija i prekidač jezika)
  usePathname: () => "/nalog",
  useRouter: () => ({ refresh: vi.fn() }),
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (key: string) => (sr as unknown as Record<string, Record<string, string>>)[ns][key],
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access.value }));

import { PasswordForm } from "@/app/nalog/password-form";
import { NalogContent as NalogPage } from "@/app/nalog/content";
import { isProtectedPath } from "@/lib/supabase/route-guard";

const wrap = (ui: React.ReactNode) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    {ui}
  </NextIntlClientProvider>
);
const fill = (c: string, n: string, k: string) => {
  fireEvent.change(screen.getByLabelText("Trenutna lozinka"), { target: { value: c } });
  fireEvent.change(screen.getByLabelText("Nova lozinka"), { target: { value: n } });
  fireEvent.change(screen.getByLabelText("Potvrda nove lozinke"), { target: { value: k } });
  fireEvent.click(screen.getByRole("button", { name: "Promijeni lozinku" }));
};

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("F018 forma promjene lozinke", () => {
  it("test_AS_161_success_shows_toast_and_clears_form", async () => {
    m.action.mockResolvedValue({ ok: true });
    render(wrap(<PasswordForm />));
    fill("staraLozinka1", "novaLozinka22", "novaLozinka22");
    await waitFor(() => expect(m.toastOk).toHaveBeenCalledWith("Lozinka je promijenjena."));
    expect((screen.getByLabelText("Nova lozinka") as HTMLInputElement).value).toBe("");
    const sent = m.action.mock.calls[0][1] as FormData;
    expect(sent.get("currentPassword")).toBe("staraLozinka1");
    expect(sent.get("newPassword")).toBe("novaLozinka22");
  });
  it("test_AS_161_kept_sessions_are_told_apart_from_a_failed_change", async () => {
    m.action.mockResolvedValue({ ok: true, sessionsKept: true });
    render(wrap(<PasswordForm />));
    fill("staraLozinka1", "novaLozinka22", "novaLozinka22");
    await waitFor(() => expect(m.toastOk).toHaveBeenCalledWith("Lozinka je promijenjena, ali odjava na ostalim uređajima nije uspjela."));
    expect(m.toastErr).not.toHaveBeenCalled();
    expect((screen.getByLabelText("Nova lozinka") as HTMLInputElement).value).toBe("");
  });
  it("test_AS_161_field_error_is_shown_next_to_field_in_user_language", async () => {
    m.action.mockResolvedValue({ ok: false, error: "wrongCurrent", field: "currentPassword" });
    render(wrap(<PasswordForm />));
    fill("x", "novaLozinka22", "novaLozinka22");
    expect(await screen.findByRole("alert")).toHaveTextContent("Trenutna lozinka nije ispravna.");
    expect(m.toastOk).not.toHaveBeenCalled();
  });
  it("test_AS_161_generic_error_is_shown_as_toast", async () => {
    m.action.mockResolvedValue({ ok: false, error: "generic" });
    render(wrap(<PasswordForm />));
    fill("a", "novaLozinka22", "novaLozinka22");
    await waitFor(() => expect(m.toastErr).toHaveBeenCalledWith("Došlo je do greške. Pokušajte ponovo."));
  });
  it("test_AS_161_page_renders_for_logged_in_roles_and_redirects_others", async () => {
    m.access.value = { kind: "allowed", role: "staff" };
    render(wrap(await NalogPage()));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Moj nalog");
    m.access.value = { kind: "superadmin" };
    render(wrap(await NalogPage()));
    m.access.value = { kind: "anonymous" };
    await expect(NalogPage()).rejects.toThrow("REDIRECT:/prijava");
    m.access.value = { kind: "disabled" };
    await expect(NalogPage()).rejects.toThrow("REDIRECT:/iskljucen");
  });
  it("test_AS_161_account_route_is_protected_in_proxy", () => {
    expect(isProtectedPath("/nalog")).toBe(true);
    expect(isProtectedPath("/prijava")).toBe(false);
  });
});
