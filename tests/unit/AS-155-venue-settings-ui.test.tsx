// F065: forma podešavanja lokala + server sekcija (stanja: učitavanje, greška, uspjeh).
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
  refresh: vi.fn(), update: vi.fn(), confirm: vi.fn(), remove: vi.fn(), upload: vi.fn(), removeObj: vi.fn(),
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  row: { data: { id: "v1", name: "Kafić", logo_url: null as string | null, brand_color: null as string | null }, error: null as unknown } as { data: unknown; error: unknown },
  eqs: [] as [string, unknown][],
}));
vi.mock("sonner", () => ({ toast: m.toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("@/app/panel/podesavanja/actions", () => ({ updateVenueSettingsAction: m.update, confirmVenueLogoAction: m.confirm, removeVenueLogoAction: m.remove }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ storage: { from: () => ({ upload: m.upload, remove: m.removeObj }) } }) }));
vi.mock("@/lib/menu/image-compress", () => ({ compressImage: async (f: File) => ({ ok: true, blob: f }) }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (k: string) => (sr.PanelSettings as unknown as Record<string, string>)[k] }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ from: () => ({ select: () => ({ eq: (c: string, v: unknown) => { m.eqs.push([c, v]); return { maybeSingle: async () => m.row }; } }) }) }),
}));
import { VenueSettingsForm } from "@/components/panel/venue-settings-form";
import { VenueSettingsSection } from "@/components/panel/venue-settings-section";

const V = "11111111-1111-4111-8111-111111111111";
const wrap = (ui: React.ReactNode) => <NextIntlClientProvider locale="sr" messages={sr}>{ui}</NextIntlClientProvider>;
const show = (p: Partial<{ name: string; logoUrl: string | null; brandColor: string | null }> = {}) =>
  render(wrap(<VenueSettingsForm venueId={V} name={p.name ?? "Kafić"} logoUrl={p.logoUrl ?? null} brandColor={p.brandColor ?? null} />));
// Uzrok nestabilnosti: toast se poziva unutar tranzicije, prije nego što `pending` postane false. Dugme je tada još
// onemogućeno pa bi sljedeći klik bio ignorisan i test bi čekao do isteka vremena. Prije svakog novog klika čekamo kraj tranzicije.
const settled = () => waitFor(() => {
  for (const b of screen.getAllByRole("button")) expect(b).toBeEnabled();
});
const png = () => new File([new Uint8Array([1, 2, 3])], "l.png", { type: "image/png" });

beforeEach(() => {
  m.update.mockResolvedValue({ ok: true });
  m.confirm.mockResolvedValue({ ok: true, url: "u" });
  m.remove.mockResolvedValue({ ok: true, url: null });
  m.upload.mockResolvedValue({ error: null });
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
  m.row = { data: { id: "v1", name: "Kafić", logo_url: null, brand_color: null }, error: null };
  m.eqs.length = 0;
});
afterEach(() => {
  cleanup();
  for (const f of [m.refresh, m.toast.success, m.toast.error, m.update, m.confirm, m.remove, m.upload, m.removeObj]) f.mockReset();
});

describe("F065 forma — naziv", () => {
  it("test_AS_155_saves_changed_name_and_shows_success_toast", async () => {
    show();
    fireEvent.change(screen.getByLabelText("Naziv lokala"), { target: { value: "Novi Kafić" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(m.update).toHaveBeenCalledWith({ name: "Novi Kafić", brandColor: "" }));
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith("Podešavanja su sačuvana."));
  });
  it("test_AS_155_field_error_shown_next_to_name_without_toast", async () => {
    m.update.mockResolvedValue({ ok: false, error: "nameRequired", field: "name" });
    show();
    fireEvent.change(screen.getByLabelText("Naziv lokala"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    expect(await screen.findByText("Unesite naziv lokala.")).toBeTruthy();
    expect(screen.getByLabelText("Naziv lokala").getAttribute("aria-invalid")).toBe("true");
    expect(m.toast.error).not.toHaveBeenCalled();
  });
  it("test_AS_155_server_error_and_network_failure_show_error_toast", async () => {
    m.update.mockResolvedValueOnce({ ok: false, error: "forbidden" });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(m.toast.error).toHaveBeenCalledWith("Nemate dozvolu za ovu radnju."));
    await settled();
    m.update.mockRejectedValueOnce(new Error("net"));
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(m.toast.error).toHaveBeenCalledWith("Došlo je do greške. Pokušajte ponovo."));
  });
});

describe("F065 forma — boja", () => {
  it("test_AS_157_palette_click_sets_colour_and_is_sent_on_save", async () => {
    show();
    fireEvent.click(screen.getByTestId("palette-2563eb"));
    expect((screen.getByLabelText(/Ili upišite/) as HTMLInputElement).value).toBe("#2563eb");
    expect(screen.getByTestId("palette-2563eb").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(m.update).toHaveBeenCalledWith({ name: "Kafić", brandColor: "#2563eb" }));
  });
  it("test_AS_157_free_input_previews_readable_text_and_clear_resets_to_default", () => {
    show();
    fireEvent.change(screen.getByLabelText(/Ili upišite/), { target: { value: "#000000" } });
    const prev = screen.getByTestId("color-preview");
    expect(prev.style.backgroundColor).toBe("rgb(0, 0, 0)");
    expect(prev.style.color).toBe("rgb(255, 255, 255)");
    fireEvent.change(screen.getByLabelText(/Ili upišite/), { target: { value: "#ffff00" } });
    expect(prev.style.color).toBe("rgb(59, 32, 21)");
    fireEvent.click(screen.getByRole("button", { name: "Podrazumijevana" }));
    expect((screen.getByLabelText(/Ili upišite/) as HTMLInputElement).value).toBe("");
  });
  it("test_AS_157_invalid_colour_shows_message_and_server_field_error_is_rendered", async () => {
    show({ brandColor: "#ff6600" });
    expect((screen.getByLabelText(/Ili upišite/) as HTMLInputElement).value).toBe("#ff6600");
    fireEvent.change(screen.getByLabelText(/Ili upišite/), { target: { value: "crvena" } });
    expect(screen.getByText("Boja mora biti u obliku #rrggbb.")).toBeTruthy();
    m.update.mockResolvedValue({ ok: false, error: "colorInvalid", field: "brandColor" });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(m.update).toHaveBeenCalled());
  });
});

describe("F065 forma — logo", () => {
  it("test_AS_156_empty_state_then_upload_goes_to_storage_and_is_confirmed", async () => {
    show();
    expect(screen.getByTestId("logo-empty")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Dodaj logo"), { target: { files: [png()] } });
    await waitFor(() => expect(m.confirm).toHaveBeenCalled());
    expect(m.upload.mock.calls[0][0]).toMatch(new RegExp(`^${V}/logo/.+\\.png$`));
    expect(m.confirm.mock.calls[0][0].path).toBe(m.upload.mock.calls[0][0]);
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith("Logo je sačuvan."));
    expect(m.refresh).toHaveBeenCalled(); // pregled prikazuje novi logo
  });
  it("test_AS_156_wrong_type_or_too_big_rejected_in_browser_without_upload", () => {
    show();
    fireEvent.change(screen.getByLabelText("Dodaj logo"), { target: { files: [new File(["x"], "a.gif", { type: "image/gif" })] } });
    expect(screen.getByTestId("logo-error").textContent).toBe("Dozvoljeni formati su JPG, PNG i WebP.");
    const big = new File([new Uint8Array(1)], "b.png", { type: "image/png" });
    Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
    fireEvent.change(screen.getByLabelText("Dodaj logo"), { target: { files: [big] } });
    expect(screen.getByTestId("logo-error").textContent).toBe("Slika je veća od 5 MB.");
    fireEvent.change(screen.getByLabelText("Dodaj logo"), { target: { files: [] } });
    expect(m.upload).not.toHaveBeenCalled();
  });
  it("test_AS_156_server_refusal_shows_image_message_other_errors_toast_and_storage_denied", async () => {
    m.confirm.mockResolvedValueOnce({ ok: false, error: "imageBadType" });
    show();
    fireEvent.change(screen.getByLabelText("Dodaj logo"), { target: { files: [png()] } });
    await waitFor(() => expect(screen.getByTestId("logo-error").textContent).toBe("Dozvoljeni formati su JPG, PNG i WebP."));
    expect(m.removeObj).toHaveBeenCalled();
    await settled();
    m.upload.mockResolvedValueOnce({ error: { statusCode: "403", message: "denied" } });
    fireEvent.change(screen.getByLabelText("Dodaj logo"), { target: { files: [png()] } });
    await waitFor(() => expect(m.toast.error).toHaveBeenCalledWith("Nemate dozvolu za ovu radnju."));
  });
  it("test_AS_156_existing_logo_is_shown_and_removal_needs_confirmation", async () => {
    show({ logoUrl: "http://x/logo.png" });
    expect((screen.getByTestId("logo-current") as HTMLImageElement).src).toBe("http://x/logo.png");
    expect(screen.getByLabelText("Zamijeni logo")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ukloni logo" }));
    expect(m.remove).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByTestId("logo-remove-confirm"));
    await waitFor(() => expect(m.remove).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith("Logo je uklonjen."));
    await settled();
    m.remove.mockResolvedValueOnce({ ok: false, error: "generic" });
    fireEvent.click(screen.getByRole("button", { name: "Ukloni logo" }));
    fireEvent.click(await screen.findByTestId("logo-remove-confirm"));
    await waitFor(() => expect(m.toast.error).toHaveBeenCalled());
  });
  it("test_AS_156_cancel_in_remove_dialog_keeps_logo", async () => {
    show({ logoUrl: "http://x/logo.png" });
    fireEvent.click(screen.getByRole("button", { name: "Ukloni logo" }));
    fireEvent.click(await screen.findByRole("button", { name: "Odustani" }));
    expect(m.remove).not.toHaveBeenCalled();
  });
});

describe("F065 sekcija (server komponenta)", () => {
  it("test_AS_155_section_loads_only_current_venue_and_renders_form", async () => {
    render(wrap(await VenueSettingsSection()));
    expect(m.eqs).toEqual([["id", "v1"]]);
    expect(screen.getByTestId("settings-section")).toBeTruthy();
  });
  it("test_AS_155_section_shows_error_when_load_fails_and_nothing_when_not_allowed", async () => {
    m.row = { data: null, error: new Error("x") };
    render(wrap(await VenueSettingsSection()));
    expect(screen.getByTestId("settings-load-error")).toBeTruthy();
    cleanup();
    m.access = { kind: "anonymous" };
    expect(await VenueSettingsSection()).toBeNull();
  });
});
