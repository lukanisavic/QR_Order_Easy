/**
 * F220: superadmin, prijava i pomoćne stranice u odobrenom svijetlom izgledu (AS-207, AS-192 za sve stranice)
 * i dodaci: ime dugmeta X, prevedeno dugme za datoteku, grupe kod proizvoda, podrazumijevana narandžasta.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({ path: "/admin", access: { kind: "anonymous" } as Record<string, unknown> }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/navigation", () => ({
  usePathname: () => m.path,
  useRouter: () => ({ refresh: vi.fn() }),
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => {
    const { createTranslator } = await import("next-intl");
    return createTranslator({ locale: "sr-Latn", messages: sr as never, namespace: ns as never });
  },
}));
vi.mock("@/i18n/actions", () => ({ setLocale: vi.fn() }));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole: vi.fn(async () => ({ kind: "superadmin" })), getVenueAccess: async () => m.access }));
vi.mock("@/lib/auth/logout", () => ({ logout: vi.fn() }));
vi.mock("@/app/(auth)/prijava/actions", () => ({ loginAction: vi.fn() }));
vi.mock("@/app/(auth)/registracija/actions", () => ({ registerOwnerAction: vi.fn() }));
vi.mock("@/app/nalog/actions", () => ({ changePasswordAction: vi.fn() }));

import { PrijavaContent } from "@/app/(auth)/prijava/content";
import RegistracijaPage from "@/app/(auth)/registracija/page";
import { NaCekanjuContent } from "@/app/(auth)/na-cekanju/content";
import { AdminLayoutContent } from "@/app/admin/layout-content";
import GlobalError from "@/app/global-error";
import { IskljucenContent } from "@/app/iskljucen/content";
import { NalogContent } from "@/app/nalog/content";
import NotFound from "@/app/not-found";
import { OdbijenContent } from "@/app/odbijen/content";
import { FilePicker } from "@/components/panel/file-picker";
import { ProductsManager } from "@/components/panel/products-manager";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { BRAND_PALETTE } from "@/lib/venue/settings";

const file = (p: string) => readFileSync(path.resolve(import.meta.dirname, "../..", p), "utf8");
const wrap = (ui: React.ReactNode, messages: typeof sr = sr, locale = "sr-Latn") => (
  <NextIntlClientProvider locale={locale} messages={messages}>
    {ui}
  </NextIntlClientProvider>
);

beforeEach(() => {
  m.path = "/admin";
  m.access = { kind: "anonymous" };
});
afterEach(cleanup);

const oneLogo = () => {
  expect(screen.getAllByTestId("logo")).toHaveLength(1);
  expect(screen.getByRole("img", { name: "QR Order Easy" }).tagName.toLowerCase()).toBe("svg");
};

describe("F220 okvir superadmina", () => {
  it.each([
    ["/admin", "Pregled"],
    ["/admin/lokali/abc/meni", "Pregled"],
    ["/admin/lokali/novi", "Novi lokal"],
    ["/admin/poruke", "Poruke"],
  ])("test_AS_207_admin_navy_navigation_marks_the_current_page_%s", async (at, label) => {
    m.path = at;
    render(wrap(await AdminLayoutContent({ children: <p>sadrzaj</p> })));
    expect(screen.getByTestId("admin-frame").className).toContain("theme-brand");
    const nav = screen.getByRole("navigation", { name: "Navigacija superadmina" });
    expect(nav.parentElement!.className).toContain("bg-sidebar");
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => [l.textContent, l.getAttribute("href")])).toEqual([["Pregled", "/admin"], ["Novi lokal", "/admin/lokali/novi"], ["Poruke", "/admin/poruke"], ["Promijeni lozinku", "/nalog"]]);
    for (const l of links) expect(l.className).toContain("min-h-12");
    const active = links.filter((l) => l.getAttribute("aria-current") === "page");
    expect(active.map((l) => l.textContent)).toEqual([label]);
    expect(active[0].className).toContain("bg-sidebar-primary");
  });

  it("test_AS_192_admin_and_superadmin_account_show_one_svg_logo", async () => {
    render(wrap(await AdminLayoutContent({ children: null })));
    oneLogo();
    cleanup();
    m.path = "/nalog";
    m.access = { kind: "superadmin" };
    render(wrap(await NalogContent()));
    oneLogo();
    expect(screen.getByTestId("admin-frame")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Promijeni lozinku" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Promijeni lozinku" }).className).toContain("min-h-12");
  });
});

describe("F220 javne stranice", () => {
  const pages: Array<[string, () => Promise<React.ReactNode>, Record<string, unknown>]> = [
    ["prijava", () => PrijavaContent({ searchParams: Promise.resolve({}) }), { kind: "anonymous" }],
    ["registracija", () => RegistracijaPage(), { kind: "anonymous" }],
    ["na_cekanju", () => NaCekanjuContent(), { kind: "pending", role: "owner" }],
    ["odbijen", () => OdbijenContent(), { kind: "rejected", role: "owner" }],
    ["iskljucen", () => IskljucenContent(), { kind: "disabled", role: "owner" }],
    ["404", () => NotFound(), { kind: "anonymous" }],
  ];

  it.each(pages)("test_AS_192_%s_shows_the_svg_logo_on_a_light_page", async (_name, page, access) => {
    m.access = access;
    render(wrap(await page()));
    oneLogo();
    expect(screen.getByTestId("public-shell").className).toContain("theme-brand");
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    for (const b of screen.queryAllByRole("button")) expect(b.className).toContain("min-h-");
    for (const i of document.querySelectorAll("input:not([type=hidden])")) expect(i.className).toContain("min-h-11");
  });

  it("test_AS_207_global_error_is_light_even_without_the_app_stylesheet", () => {
    const html = renderToStaticMarkup(<GlobalError error={new Error("x")} />);
    expect(html).toContain("background:#eff1f5");
    expect(html).toContain("color-scheme:light");
    expect(html).toContain("min-height:48px");
    expect(html).toContain("<svg");
  });

  it("test_AS_207_static_check_no_page_or_component_uses_a_dark_theme", () => {
    for (const p of ["src/app/layout.tsx", "src/app/dev/tema/page.tsx", "src/components/ui/button.tsx", "src/components/ui/input.tsx", "src/components/ui/badge.tsx"]) {
      expect(file(p), p).not.toMatch(/theme-dark|\sdark:/);
    }
  });
});

describe("F220 dodaci panela", () => {
  it.each([
    ["sr", sr, "Zatvori"],
    ["en", en, "Close"],
  ] as const)("test_AS_207_dialog_close_button_is_named_in_the_%s_panel_language", (locale, messages, name) => {
    render(
      wrap(
        <Dialog open>
          <DialogContent>
            <DialogTitle>N</DialogTitle>
          </DialogContent>
        </Dialog>,
        messages as typeof sr,
        locale,
      ),
    );
    expect(screen.getByRole("button", { name })).toBeInTheDocument();
  });

  it("test_AS_207_file_button_is_translated_and_the_input_stays_keyboard_and_screen_reader_reachable", () => {
    const onChange = vi.fn();
    render(<FilePicker id="f" buttonLabel="Izaberi datoteku" status="Nijedna datoteka nije izabrana" onChange={onChange} />);
    const input = screen.getByLabelText("Izaberi datoteku") as HTMLInputElement;
    expect(input.type).toBe("file");
    expect(input.className).toContain("sr-only"); // skriveno samo vizuelno, nikad display:none
    expect(input.tabIndex).toBe(0);
    input.focus();
    expect(document.activeElement).toBe(input);
    const button = screen.getByText("Izaberi datoteku");
    expect(button.className).toContain("min-h-11");
    expect(button.className).toContain("peer-focus-visible:outline");
    fireEvent.change(input, { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("test_AS_207_products_show_their_menu_group_in_the_list_and_in_the_category_choice", () => {
    const ok = async () => ({ ok: true }) as const;
    render(
      wrap(
        <ProductsManager
          categories={[{ id: "a", name: "Pivo", menuGroup: "pice" }, { id: "b", name: "Pizze", menuGroup: "hrana" }]}
          products={[{ id: "p", categoryId: "b", name: "Margarita", description: null, price: 7 }]}
          actions={{ create: ok, update: ok, remove: ok, setPrice: ok, setHidden: ok }}
        />,
      ),
    );
    expect(screen.getAllByTestId("products-category-group").map((e) => e.textContent)).toEqual(["Piće", "Hrana"]);
    fireEvent.click(screen.getByRole("button", { name: "Dodaj proizvod" }));
    const groups = [...screen.getByLabelText("Kategorija").querySelectorAll("optgroup")];
    expect(groups.map((g) => [g.label, g.textContent])).toEqual([["Piće", "Pivo"], ["Hrana", "Pizze"]]);
  });

  it("test_AS_207_first_offered_colour_and_field_example_match_the_default_menu_orange", () => {
    const orange = /\.theme-guest\s*\{[^}]*--brand-color:\s*(#[0-9a-f]{6})/.exec(file("src/app/globals.css"))![1];
    expect(BRAND_PALETTE[0]).toBe(orange);
    expect(file("src/components/panel/venue-settings-form.tsx")).toContain(`placeholder="${orange}"`);
  });
});
