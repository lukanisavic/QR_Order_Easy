// F177 (AS-185): ako se logo ne može ugraditi, vlasnik dobija obavijest, greška ide u Sentry, a PDF se i dalje pravi.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { QrPdfExport } from "@/components/panel/qr-pdf-export";
import { loadVenueLogo } from "@/lib/qr/logo";
import { buildQrPdf } from "@/lib/qr/pdf";

const captureMessage = vi.hoisted(() => vi.fn());
vi.mock("@sentry/nextjs", () => ({ captureMessage, captureException: vi.fn() }));

const font = new Uint8Array(readFileSync("public/fonts/NotoSans-Regular.ttf"));
const fontBuf = font.buffer.slice(font.byteOffset, font.byteOffset + font.byteLength);
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
const SB = "https://abc.supabase.co";
const LOGO = `${SB}/storage/v1/object/public/b/logo.png`;
// F208: izrada PDF-a pod opterećenjem traje duže od podrazumijevane 1 s.
const SLOW = { timeout: 15_000 };

afterEach(() => {
  cleanup();
  captureMessage.mockClear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const setup = (logoUrl: string | null) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <QrPdfExport tables={[{ name: "Sto 1", token: "t1" }]} logoUrl={logoUrl} />
    </NextIntlClientProvider>,
  );

function stubDownload(logoResponse: () => Promise<unknown>) {
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SB);
  vi.stubGlobal("fetch", vi.fn(async (u: string) => (String(u).includes("NotoSans") ? { ok: true, arrayBuffer: async () => fontBuf } : logoResponse())));
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
  return click;
}

describe("AS-185 obavijest o logou koji nije ugrađen", () => {
  it("test_AS_185_logo_fetch_failure_shows_owner_notice_reports_to_sentry_and_still_downloads_pdf", async () => {
    const click = stubDownload(async () => ({ ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) }));
    setup(LOGO);
    fireEvent.click(screen.getByTestId("qr-pdf-download"));
    await waitFor(() => expect(click).toHaveBeenCalled(), SLOW);
    expect(await screen.findByTestId("qr-pdf-logo-notice", {}, SLOW)).toHaveTextContent("bez logoa");
    expect(captureMessage).toHaveBeenCalledTimes(1);
    expect(captureMessage.mock.calls[0][0]).toContain("http_404");
  });
  it("test_AS_185_logo_that_loads_shows_no_notice_and_no_sentry_event", async () => {
    const click = stubDownload(async () => ({ ok: true, arrayBuffer: async () => PNG.buffer.slice(PNG.byteOffset, PNG.byteOffset + PNG.byteLength) }));
    setup(LOGO);
    fireEvent.click(screen.getByTestId("qr-pdf-download"));
    await waitFor(() => expect(click).toHaveBeenCalled(), SLOW);
    expect(screen.queryByTestId("qr-pdf-logo-notice")).toBeNull();
    expect(captureMessage).not.toHaveBeenCalled();
  });
  it("test_AS_185_venue_without_logo_gets_no_notice", async () => {
    const click = stubDownload(async () => {
      throw new Error("logo must not be fetched");
    });
    setup(null);
    fireEvent.click(screen.getByTestId("qr-pdf-download"));
    await waitFor(() => expect(click).toHaveBeenCalled(), SLOW);
    expect(screen.queryByTestId("qr-pdf-logo-notice")).toBeNull();
    expect(captureMessage).not.toHaveBeenCalled();
  });
});

describe("AS-185 povratni pozivi pri neuspjehu", () => {
  const f = (b: Uint8Array, status = 200) => (async () => new Response(b as BlobPart, { status })) as unknown as typeof fetch;
  it("test_AS_185_loadVenueLogo_calls_onFail_with_reason_only_when_a_logo_was_set", async () => {
    const reasons: string[] = [];
    const onFail = (r: string) => reasons.push(r);
    await loadVenueLogo(null, { supabaseUrl: SB, onFail });
    expect(reasons).toEqual([]);
    await loadVenueLogo("https://evil.test/x.png", { supabaseUrl: SB, fetchFn: f(PNG), onFail });
    await loadVenueLogo(LOGO, { supabaseUrl: SB, fetchFn: f(new Uint8Array(0), 500), onFail });
    await loadVenueLogo(LOGO, { supabaseUrl: SB, fetchFn: f(new Uint8Array([1, 2, 3, 4])), onFail });
    await loadVenueLogo(LOGO, { supabaseUrl: SB, fetchFn: (async () => { throw new Error("net"); }) as unknown as typeof fetch, onFail });
    expect(reasons).toEqual(["foreign_url", "http_500", "unknown_format", "fetch_error"]);
    await loadVenueLogo(LOGO, { supabaseUrl: SB, fetchFn: f(PNG), onFail });
    expect(reasons).toHaveLength(4);
  });
  it("test_AS_185_buildQrPdf_reports_unembeddable_logo_via_onLogoFailed", async () => {
    let n = 0;
    const tables = [{ name: "Sto 1", url: "https://x.test/m/a" }];
    await buildQrPdf({ tables, text: "t", fontBytes: font, logo: { bytes: new Uint8Array([0x89, 0x50, 0, 0]) }, onLogoFailed: () => n++ });
    expect(n).toBe(1);
    await buildQrPdf({ tables, text: "t", fontBytes: font, logo: { bytes: PNG }, onLogoFailed: () => n++ });
    expect(n).toBe(1);
  });
});
