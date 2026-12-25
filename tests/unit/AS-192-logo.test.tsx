/**
 * AS-192: Logo „QR Order Easy“ (QR, poklopac, uglovi, naziv) prikazuje se kao SVG na landing stranici i u svim panelima.
 * (F210: zaglavlja; puni prolaz kroz sve stranice panela završavaju F218–F220.)
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), usePathname: () => "/panel" }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next-intl/server", () => ({ getTranslations: async (ns: string) => (k: string) => k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], (sr as Record<string, unknown>)[ns]) as string }));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole: vi.fn(async () => ({ kind: "anonymous" })) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/components/panel/trial-banner", () => ({ TrialBanner: () => null }));

import { AdminLayoutContent } from "@/app/admin/layout-content";
import { OsobljeLayoutContent } from "@/app/osoblje/layout-content";
import { PanelLayoutContent } from "@/app/panel/layout-content";
import { Logo } from "@/components/brand/logo";
import { LandingHeader } from "@/components/landing/landing-header";

afterEach(cleanup);

const file = (p: string) => readFileSync(path.resolve(import.meta.dirname, "../..", p), "utf8");
const wrap = (ui: React.ReactNode) => (
  <NextIntlClientProvider locale="sr-Latn" messages={sr}>{ui}</NextIntlClientProvider>
);
const paths = (svg: string) => [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);

describe("AS-192 logo", () => {
  it("test_AS_192_logo_is_svg_with_qr_cloche_corners_and_name", () => {
    render(<Logo />);
    const svg = screen.getByRole("img", { name: "QR Order Easy" });
    expect(svg.tagName.toLowerCase()).toBe("svg");
    const drawn = [...svg.querySelectorAll("path")].map((p) => p.getAttribute("d") ?? "");
    expect(svg.querySelector('path[stroke="#F2A01E"]')).not.toBeNull(); // uglovi
    expect(drawn.filter((d) => d.startsWith("M22 19H38") || d.startsWith("M62 19H78") || d.startsWith("M22 57H38"))).toHaveLength(3); // QR oznake
    expect(drawn.some((d) => d.startsWith("M46 84C"))).toBe(true); // poklopac
    expect(svg.querySelector("circle")).not.toBeNull();
    expect(screen.getByTestId("logo").textContent).toBe("QR OrderEasy");
  });

  it("test_AS_192_logo_has_light_and_dark_variants_and_scales_with_size", () => {
    const { rerender } = render(<Logo variant="light" size={50} />);
    const qr = () => screen.getByRole("img").querySelector("g")!.getAttribute("fill");
    expect(qr()).toBe("#0E1726");
    expect(screen.getByText("Easy")).toHaveStyle({ color: "#D97F00" });
    rerender(<Logo variant="dark" size={100} />);
    expect(qr()).toBe("#FFFFFF");
    expect(screen.getByText("Easy")).toHaveStyle({ color: "#F2A01E" });
    expect(screen.getByRole("img")).toHaveAttribute("width", "100");
    expect(screen.getByText("Easy").parentElement).toHaveStyle({ fontSize: "44px" });
  });

  it("test_AS_192_landing_header_shows_logo_linking_home_on_light_background", async () => {
    render(wrap(await LandingHeader()));
    const home = screen.getByRole("link", { name: "QR Order Easy" });
    expect(home).toHaveAttribute("href", "/");
    expect(within(home).getByTestId("logo")).toHaveAttribute("data-variant", "light"); // F211: svijetlo zaglavlje
  });

  it.each([
    ["admin", AdminLayoutContent],
    ["panel", PanelLayoutContent],
    ["osoblje", OsobljeLayoutContent],
  ] as const)("test_AS_192_%s_panel_header_shows_one_logo", async (_name, Layout) => {
    render(wrap(await Layout({ children: <p>sadrzaj</p> })));
    const header = screen.getByTestId("panel-header");
    expect(within(header).getByRole("img", { name: "QR Order Easy" })).toBeInTheDocument();
    expect(screen.getAllByTestId("logo")).toHaveLength(1);
  });

  it("test_AS_192_favicon_is_the_same_mark", () => {
    const mark = paths(file("src/components/brand/logo.tsx"));
    expect(mark.length).toBeGreaterThan(8);
    expect(paths(file("src/app/icon.svg"))).toEqual(mark);
    const ico = readFileSync(path.resolve(import.meta.dirname, "../../src/app/favicon.ico"));
    expect([ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([1, 3]);
    expect([0, 1, 2].map((i) => ico[6 + 16 * i])).toEqual([16, 32, 48]);
  });
});

// Kontrast tekst/pozadina novih tema (DoD: najmanje 4,5:1; obrub fokusa najmanje 3:1).
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("AS-192 teme uz logo (F210)", () => {
  const css = file("src/app/globals.css");
  it.each(["theme-brand", "theme-guest"])("test_AS_192_F210_%s_text_pairs_meet_4_5_to_1", (theme) => {
    const body = new RegExp(`\\n\\.${theme} \\{([^}]*)\\}`).exec(css)![1];
    const v = Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
    const pairs: [string, string][] = [
      ["foreground", "background"], ["card-foreground", "card"], ["popover-foreground", "popover"],
      ["primary-foreground", "primary"], ["secondary-foreground", "secondary"], ["muted-foreground", "background"],
      ["muted-foreground", "muted"], ["muted-foreground", "card"], ["accent-foreground", "accent"],
      ["destructive", "card"], ["destructive", "background"],
    ];
    for (const [fg, bg] of pairs) expect(contrast(v[fg], v[bg]), `${fg} na ${bg}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(v.ring, v.background), "fokus").toBeGreaterThanOrEqual(3);
  });
});
