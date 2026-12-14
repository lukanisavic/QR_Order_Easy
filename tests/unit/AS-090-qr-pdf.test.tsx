import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { NextIntlClientProvider } from "next-intl";
import { PDFDocument } from "pdf-lib";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { inspectPdf } from "../helpers/pdf-inspect";
import { QrPdfExport } from "@/components/panel/qr-pdf-export";
import { buildQrPdf, DEFAULT_CARD_TEXT, layoutCards, parseCardText, qrMatrix } from "@/lib/qr/pdf";
import { tableUrl } from "@/lib/qr/token";

const font = new Uint8Array(readFileSync("public/fonts/NotoSans-Regular.ttf"));
const mk = (n: number, extra: Partial<{ isActive: boolean }> = {}) =>
  Array.from({ length: n }, (_, i) => ({ name: `Sto ${i + 1}`, url: tableUrl(`tok${i}`, "https://x.test"), ...extra }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("PDF layout and generation", () => {
  it("test_AS_090_every_active_table_gets_a_card_with_name_text_and_qr_url", () => {
    const tables = [...mk(3), { name: "Neaktivan", url: "u", isActive: false }];
    const cards = layoutCards(tables, DEFAULT_CARD_TEXT);
    expect(cards).toHaveLength(3);
    expect(cards.map((c) => c.name)).toEqual(["Sto 1", "Sto 2", "Sto 3"]);
    expect(cards.every((c) => c.text === "Skeniraj i poruči")).toBe(true);
    expect(cards.map((c) => c.url)).toEqual(mk(3).map((t) => t.url));
  });
  it("test_AS_090_four_cards_per_a4_page_without_overlap", async () => {
    const cards = layoutCards(mk(9), "x");
    expect(new Set(cards.map((c) => c.page)).size).toBe(3);
    const first = cards.filter((c) => c.page === 0);
    expect(first).toHaveLength(4);
    expect(new Set(first.map((c) => `${c.x}:${c.y}`)).size).toBe(4);
    const pdf = await PDFDocument.load(await buildQrPdf({ tables: mk(9), text: "Skeniraj i poruči", fontBytes: font }));
    expect(pdf.getPageCount()).toBe(3);
  });
  it("test_AS_090_pdf_embeds_czech_free_serbian_letters_and_is_valid", async () => {
    const bytes = await buildQrPdf({ tables: [{ name: "Šank čćžđ", url: "https://x.test/m/a" }], text: "Skeniraj i poruči", fontBytes: font });
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
  it("test_AS_090_qr_matrix_is_derived_from_table_url_only", () => {
    const a = qrMatrix("https://x.test/m/abc");
    const b = qrMatrix("https://x.test/m/abc");
    const c = qrMatrix("https://x.test/m/abd");
    const grid = (m: ReturnType<typeof qrMatrix>) => Array.from({ length: m.size * m.size }, (_, i) => m.dark(i % m.size, Math.floor(i / m.size))).join();
    expect(grid(a)).toBe(grid(b));
    expect(grid(a)).not.toBe(grid(c));
  });
  it("test_AS_090_no_active_tables_gives_valid_pdf_and_logo_garbage_is_ignored", async () => {
    const bytes = await buildQrPdf({ tables: [{ name: "x", url: "u", isActive: false }], text: "t", fontBytes: font, logo: { bytes: new Uint8Array([1, 2, 3]) } });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
});

describe("card text validation", () => {
  it("test_AS_091_default_text_and_trim", () => {
    expect(DEFAULT_CARD_TEXT).toBe("Skeniraj i poruči");
    expect(parseCardText("  Dobrodošli  ")).toEqual({ ok: true, data: "Dobrodošli" });
  });
  it("test_AS_091_failure_empty_and_too_long_rejected", () => {
    expect(parseCardText("   ")).toEqual({ ok: false, error: "textRequired" });
    expect(parseCardText("a".repeat(61))).toEqual({ ok: false, error: "textTooLong" });
    expect(parseCardText(5)).toEqual({ ok: false, error: "textRequired" });
  });
  it("test_AS_091_custom_text_is_used_on_cards", () => {
    expect(layoutCards(mk(1), "Dobrodošli")[0].text).toBe("Dobrodošli");
  });
});

const setup = (tables: { name: string; token: string }[]) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <QrPdfExport tables={tables} logoUrl={null} />
    </NextIntlClientProvider>,
  );

describe("QrPdfExport UI", () => {
  it("test_AS_091_field_defaults_to_skeniraj_i_poruci_and_can_be_edited", () => {
    setup([{ name: "Sto 1", token: "t1" }]);
    const input = screen.getByLabelText("Tekst na kartici") as HTMLInputElement;
    expect(input.value).toBe("Skeniraj i poruči");
    fireEvent.change(input, { target: { value: "Dobrodošli" } });
    expect(input.value).toBe("Dobrodošli");
  });
  it("test_AS_090_download_click_builds_pdf_and_triggers_file", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => font.buffer.slice(font.byteOffset, font.byteOffset + font.byteLength) }));
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    setup([{ name: "Sto 1", token: "t1" }]);
    fireEvent.click(screen.getByTestId("qr-pdf-download"));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(URL.createObjectURL).toHaveBeenCalled();
  });
  it("test_AS_091_custom_text_typed_in_ui_reaches_the_pdf_bytes_and_default_is_absent", async () => {
    // This test must FAIL if qr-pdf-export.tsx passes DEFAULT_CARD_TEXT instead of p.data to buildQrPdf.
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () => font.buffer.slice(font.byteOffset, font.byteOffset + font.byteLength),
      }),
    );
    let capturedBlob: Blob | null = null;
    URL.createObjectURL = vi.fn((b: unknown) => {
      capturedBlob = b as Blob;
      return "blob:x";
    });
    URL.revokeObjectURL = vi.fn();

    setup([{ name: "Sto 1", token: "t1" }]);

    // Replace the default text with a custom value that differs from DEFAULT_CARD_TEXT
    fireEvent.change(screen.getByLabelText("Tekst na kartici"), { target: { value: "Dobrodošli" } });

    // Trigger the download
    fireEvent.click(screen.getByTestId("qr-pdf-download"));
    await waitFor(() => expect(click).toHaveBeenCalled());

    // The blob must have been passed to createObjectURL
    expect(capturedBlob).not.toBeNull();

    // Convert the Blob to Uint8Array and inspect the actual PDF content
    const bytes = new Uint8Array(await capturedBlob!.arrayBuffer());
    const { texts } = await inspectPdf(bytes);

    // The custom text must appear — proves the UI input was forwarded to buildQrPdf
    expect(texts).toContain("Dobrodošli");
    // The default text must NOT appear — proves we did not fall back to DEFAULT_CARD_TEXT
    expect(texts).not.toContain("Skeniraj i poruči");
  });
  it("test_AS_091_failure_empty_text_shows_error_and_no_download", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    setup([{ name: "Sto 1", token: "t1" }]);
    fireEvent.change(screen.getByLabelText("Tekst na kartici"), { target: { value: " " } });
    fireEvent.click(screen.getByTestId("qr-pdf-download"));
    expect(await screen.findByTestId("qr-pdf-error")).toHaveTextContent("Unesite tekst kartice.");
    expect(f).not.toHaveBeenCalled();
  });
  it("test_AS_090_failure_font_network_error_shows_generic_alert", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("net")));
    setup([{ name: "Sto 1", token: "t1" }]);
    fireEvent.click(screen.getByTestId("qr-pdf-download"));
    expect(await screen.findByTestId("qr-pdf-error")).toHaveTextContent("PDF nije moguće napraviti");
  });
  it("test_AS_090_empty_state_without_active_tables_has_no_download_button", () => {
    setup([]);
    expect(screen.getByTestId("qr-pdf-empty")).toBeInTheDocument();
    expect(screen.queryByTestId("qr-pdf-download")).toBeNull();
  });
});
