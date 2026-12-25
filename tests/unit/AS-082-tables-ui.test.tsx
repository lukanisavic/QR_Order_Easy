import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (k: string) => (sr.PanelTables as unknown as Record<string, string>)[k] }));
const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  res: { data: [{ id: "t1", name: "Sto 1", number: 1, token: "aaaaaaaaaaaaaaaaaaaaaa" }] as unknown, error: null as unknown },
  eqs: [] as [string, string, unknown][],
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/app/panel/stolovi/actions", () => ({ addTablesAction: vi.fn(), renameTableAction: vi.fn(), deleteTableAction: vi.fn(), setTableActiveAction: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => ({
      select: () => ({
        eq: (c: string, v: unknown) => {
          m.eqs.push([table, c, v]);
          return { order: async () => m.res, maybeSingle: async () => ({ data: { name: "Kafić Šank" }, error: null }) };
        },
      }),
    }),
  }),
}));

import { TablesManager, type TableActions, type TableItem } from "@/components/panel/tables-manager";
import { TablesSection } from "@/components/panel/tables-section";

const acts = (): TableActions => ({
  add: vi.fn().mockResolvedValue({ ok: true }),
  rename: vi.fn().mockResolvedValue({ ok: true }),
  remove: vi.fn().mockResolvedValue({ ok: true }),
  setActive: vi.fn().mockResolvedValue({ ok: true }),
});
const T = (over: Partial<TableItem> = {}): TableItem => ({ id: "t1", name: "Sto 1", number: 1, token: "aaaaaaaaaaaaaaaaaaaaaa", isActive: true, ...over });
const setup = (tables: TableItem[], a: TableActions) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <TablesManager tables={tables} actions={a} />
    </NextIntlClientProvider>,
  );
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
  m.res = { data: [{ id: "t1", name: "Sto 1", number: 1, token: "aaaaaaaaaaaaaaaaaaaaaa" }], error: null };
  m.eqs = [];
});

describe("TablesManager", () => {
  it("test_AS_082_add_one_button_calls_add_with_count_1", async () => {
    const a = acts();
    setup([T()], a);
    fireEvent.click(screen.getByRole("button", { name: "Dodaj jedan sto" }));
    await waitFor(() => expect(a.add).toHaveBeenCalledWith({ count: 1 }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Sto je dodat."));
  });
  it("test_AS_083_add_many_submits_number_and_clears_field", async () => {
    const a = acts();
    setup([T()], a);
    const input = screen.getByLabelText("Broj stolova (1–50)");
    fireEvent.change(input, { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: "Dodaj stolove" }));
    await waitFor(() => expect(a.add).toHaveBeenCalledWith({ count: 7 }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Dodato stolova: 7."));
    expect(input).toHaveValue("");
  });
  it("test_AS_083_failure_invalid_and_over_50_blocked_client_side", () => {
    const a = acts();
    setup([T()], a);
    const input = screen.getByLabelText("Broj stolova (1–50)");
    fireEvent.change(input, { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Dodaj stolove" }));
    expect(screen.getByTestId("tables-count-error")).toHaveTextContent("cijeli broj");
    fireEvent.change(input, { target: { value: "51" } });
    fireEvent.click(screen.getByRole("button", { name: "Dodaj stolove" }));
    expect(screen.getByTestId("tables-count-error")).toHaveTextContent("Najviše 50");
    expect(a.add).not.toHaveBeenCalled();
  });
  it("test_AS_083_failure_server_count_error_shown_at_field_and_generic_as_toast", async () => {
    const a = acts();
    (a.add as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ ok: false, error: "countTooMany" }).mockRejectedValueOnce(new Error("net"));
    setup([T()], a);
    fireEvent.change(screen.getByLabelText("Broj stolova (1–50)"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Dodaj stolove" }));
    await waitFor(() => expect(screen.getByTestId("tables-count-error")).toHaveTextContent("Najviše 50"));
    // Prvi ishod stiže dok je tranzicija još u toku (dugme onemogućeno); čekamo da se oslobodi, inače je sljedeći klik izgubljen.
    await waitFor(() => expect(screen.getByRole("button", { name: "Dodaj jedan sto" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Dodaj jedan sto" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Došlo je do greške. Pokušajte ponovo."));
  });
  it("test_AS_084_rename_dialog_prefills_and_submits", async () => {
    const a = acts();
    setup([T()], a);
    fireEvent.click(screen.getByRole("button", { name: "Preimenuj Sto 1" }));
    const input = screen.getByLabelText("Naziv stola");
    expect(input).toHaveValue("Sto 1");
    fireEvent.change(input, { target: { value: "Terasa" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(a.rename).toHaveBeenCalledWith({ id: "t1", name: "Terasa" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Naziv stola je promijenjen."));
  });
  it("test_AS_084_failure_empty_name_blocked_and_server_name_error_shown", async () => {
    const a = acts();
    (a.rename as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ ok: false, error: "nameTooLong" });
    setup([T()], a);
    fireEvent.click(screen.getByRole("button", { name: "Preimenuj Sto 1" }));
    fireEvent.change(screen.getByLabelText("Naziv stola"), { target: { value: "  " } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    expect(screen.getByTestId("table-name-error")).toHaveTextContent("Unesite naziv");
    expect(a.rename).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Naziv stola"), { target: { value: "B" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(screen.getByTestId("table-name-error")).toHaveTextContent("predugačak"));
  });
  it("test_AS_084_failure_rename_other_error_is_toast", async () => {
    const a = acts();
    (a.rename as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ ok: false, error: "notFound" });
    setup([T()], a);
    fireEvent.click(screen.getByRole("button", { name: "Preimenuj Sto 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Sto više ne postoji."));
  });
  it("test_AS_095_delete_requires_confirmation_then_calls_remove", async () => {
    const a = acts();
    setup([T()], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši Sto 1" }));
    expect(a.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Da, obriši" }));
    await waitFor(() => expect(a.remove).toHaveBeenCalledWith({ id: "t1" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Sto je obrisan."));
  });
  it("test_AS_095_failure_delete_error_toast_and_cancel_does_nothing", async () => {
    const a = acts();
    (a.remove as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ ok: false, error: "forbidden" });
    setup([T()], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši Sto 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Otkaži" }));
    expect(a.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Obriši Sto 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Da, obriši" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Nemate dozvolu za ovu radnju."));
  });
  it("test_AS_082_empty_state_has_first_action", async () => {
    const a = acts();
    setup([], a);
    expect(screen.getByTestId("tables-empty")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dodaj prvi sto" }));
    await waitFor(() => expect(a.add).toHaveBeenCalledWith({ count: 1 }));
  });
});

const show = async () =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      {await TablesSection()}
    </NextIntlClientProvider>,
  );
describe("TablesSection", () => {
  it("test_AS_082_reads_only_own_venue_and_renders_rows", async () => {
    await show();
    // F215: uz stolove se čita i ime SVOG lokala (ulazi u adresu QR koda)
    expect(m.eqs).toEqual([["tables", "venue_id", "v1"], ["venues", "id", "v1"]]);
    expect(screen.getByTestId("table-name")).toHaveTextContent("Sto 1");
  });
  it("test_AS_085_qr_links_carry_the_own_venue_name", async () => {
    await show();
    expect(await screen.findByTestId("table-qr-url")).toHaveTextContent(/\/kafic-sank\/a{22}$/);
  });
  it("test_AS_082_failure_load_error_alert_and_not_allowed_renders_nothing", async () => {
    m.res = { data: null, error: new Error("x") };
    await show();
    expect(screen.getByTestId("tables-error")).toHaveTextContent("nije moguće učitati");
    cleanup();
    m.access = { kind: "anonymous" };
    m.eqs = [];
    const { container } = await show();
    expect(container).toBeEmptyDOMElement();
    expect(m.eqs).toHaveLength(0);
  });
  it("test_AS_082_null_data_renders_empty_state", async () => {
    m.res = { data: null, error: null };
    await show();
    expect(screen.getByTestId("tables-empty")).toBeInTheDocument();
  });
});
