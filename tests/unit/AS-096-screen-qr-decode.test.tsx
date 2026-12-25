import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { TableQr } from "@/components/panel/table-qr";
import { tableUrl } from "@/lib/qr/token";
import { decodeQrSvg } from "../helpers/svg-qr-raster";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

function decodeSvgDataUrl(src: string): string | undefined {
  return decodeQrSvg(decodeURIComponent(src.slice(src.indexOf(",") + 1)));
}

const wrap = (n: React.ReactNode) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    {n}
  </NextIntlClientProvider>
);

describe("QR prikazan na ekranu", () => {
  it("test_AS_096_decoder_reports_unsupported_svg_path_command_instead_of_throwing_on_null", () => {
    expect(() => decodeQrSvg('<svg viewBox="0 0 10 10"><path stroke="#000" d="M0 0C1 1 2 2 3 3"/></svg>')).toThrow(/nepodržana SVG komanda/);
    expect(() => decodeQrSvg("<svg></svg>")).toThrow(/viewBox/);
  });
  it("test_AS_096_bad_site_url_shows_qr_failed_message_instead_of_crashing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "not a url");
    render(wrap(<TableQr token="AbC123xyz987QwErTy4567" name="Sto 1" />));
    expect(await screen.findByText(sr.PanelTables.errors.qrFailed)).toBeInTheDocument();
    expect(screen.queryByTestId("table-qr-img")).toBeNull();
  });
  it("test_AS_096_missing_site_url_shows_qr_failed_message_instead_of_crashing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    render(wrap(<TableQr token="AbC123xyz987QwErTy4567" name="Sto 1" />));
    expect(await screen.findByText(sr.PanelTables.errors.qrFailed)).toBeInTheDocument();
  });
  it("test_AS_096_on_screen_qr_decodes_to_absolute_site_url_with_token", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://qr-order-easy.vercel.app/");
    render(wrap(<TableQr token="AbC123xyz987QwErTy4567" name="Sto 1" venueName="Kafić Šank" />));
    const src = (await screen.findByTestId("table-qr-img")).getAttribute("src")!;
    const decoded = decodeSvgDataUrl(src);
    expect(decoded).toBe("https://qr-order-easy.vercel.app/kafic-sank/AbC123xyz987QwErTy4567");
    expect(decoded).toMatch(/^https:\/\//);
  });
  it("test_AS_096_different_tokens_decode_to_different_urls_on_screen", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://qr.example.rs");
    const r = render(wrap(<TableQr token="tokenAAAAAAAAAAAAAAAAAA" name="A" />));
    const a = decodeSvgDataUrl((await screen.findByTestId("table-qr-img")).getAttribute("src")!);
    r.unmount();
    render(wrap(<TableQr token="tokenBBBBBBBBBBBBBBBBBB" name="A" />));
    const b = decodeSvgDataUrl((await screen.findByTestId("table-qr-img")).getAttribute("src")!);
    expect(a).toBe("https://qr.example.rs/m/tokenAAAAAAAAAAAAAAAAAA");
    expect(b).toBe("https://qr.example.rs/m/tokenBBBBBBBBBBBBBBBBBB");
  });
  it("test_AS_096_missing_site_url_fails_loudly_instead_of_relative_url", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(() => tableUrl("tok", undefined)).toThrow(/NEXT_PUBLIC_SITE_URL/);
    expect(() => tableUrl("tok", "")).toThrow(/NEXT_PUBLIC_SITE_URL/);
    expect(() => tableUrl("tok", "/relative")).toThrow(/NEXT_PUBLIC_SITE_URL/);
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(() => tableUrl("tok")).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });
  it("test_AS_096_production_requires_https_but_allows_localhost_http_and_dev_allows_http", () => {
    expect(() => tableUrl("tok", "http://qr.example.rs", true)).toThrow(/https/);
    expect(tableUrl("tok", "https://qr.example.rs", true)).toBe("https://qr.example.rs/m/tok");
    expect(tableUrl("tok", "http://localhost:3000", true)).toBe("http://localhost:3000/m/tok");
    expect(tableUrl("tok", "http://127.0.0.1:3100/", true)).toBe("http://127.0.0.1:3100/m/tok");
    expect(() => tableUrl("tok", "http://localhost.evil.com", true)).toThrow(/https/);
    expect(tableUrl("tok", "http://qr.example.rs", false)).toBe("http://qr.example.rs/m/tok");
  });
});
