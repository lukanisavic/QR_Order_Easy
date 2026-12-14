import { cleanup, render, screen } from "@testing-library/react";
import jsQR from "jsqr";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { TableQr } from "@/components/panel/table-qr";
import { tableUrl } from "@/lib/qr/token";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

/** Rasterizuje SVG koji je zaista prikazan na ekranu (qrcode: crne horizontalne linije u <path stroke>) i dekodira ga. */
function decodeSvgDataUrl(src: string): string | undefined {
  const svg = decodeURIComponent(src.slice(src.indexOf(",") + 1));
  const size = Number(/viewBox="0 0 (\d+) \d+"/.exec(svg)![1]);
  const d = /<path stroke="#000000" d="([^"]+)"/.exec(svg)![1];
  const scale = 8;
  const w = size * scale;
  const px = new Uint8ClampedArray(w * w * 4).fill(255);
  let x = 0;
  let y = 0;
  for (const m of d.matchAll(/([MmhH])\s*(-?[\d.]+)(?:\s+(-?[\d.]+))?/g)) {
    const [, cmd, a, b] = m;
    if (cmd === "M") {
      x = Number(a);
      y = Number(b);
    } else if (cmd === "m") {
      x += Number(a);
      y += Number(b);
    } else if (cmd === "h") {
      const len = Number(a);
      const row = Math.floor(y);
      for (let yy = row * scale; yy < (row + 1) * scale; yy++)
        for (let xx = x * scale; xx < (x + len) * scale; xx++) {
          const i = (yy * w + xx) * 4;
          px[i] = px[i + 1] = px[i + 2] = 0;
        }
      x += len;
    }
  }
  return jsQR(px, w, w)?.data;
}

const wrap = (n: React.ReactNode) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    {n}
  </NextIntlClientProvider>
);

describe("QR prikazan na ekranu", () => {
  it("test_AS_096_on_screen_qr_decodes_to_absolute_site_url_with_token", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://qr-order-easy.vercel.app/");
    render(wrap(<TableQr token="AbC123xyz987QwErTy4567" name="Sto 1" />));
    const src = (await screen.findByTestId("table-qr-img")).getAttribute("src")!;
    const decoded = decodeSvgDataUrl(src);
    expect(decoded).toBe("https://qr-order-easy.vercel.app/m/AbC123xyz987QwErTy4567");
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
});
