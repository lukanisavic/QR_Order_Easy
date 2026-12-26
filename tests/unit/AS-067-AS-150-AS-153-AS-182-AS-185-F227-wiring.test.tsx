// F227 (M9 scrutiny 3. prolaz, nalaz 2): testovi koji primijete da je ponašanje tiho nestalo. Dokazi u pravom
// pregledniku su u e2e (AS-067.spec.ts, owner-stats, AS-185-qr-pdf-logo); ovdje su isti gubici uhvaćeni bez baze.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { resolveAsync } from "../helpers/resolve-async";
import { pdfImages } from "../helpers/pdf-inspect";

const m = vi.hoisted(() => ({ load: vi.fn(), logoPath: null as string | null }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: "PanelStats" | "PanelQrPdf") => (k: string) => (sr[ns] as unknown as Record<string, string>)[k] ?? k,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/auth/page-guard", () => ({ PageGuard: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => ({ kind: "allowed", role: "owner", venueId: "v1" }) }));
vi.mock("@/lib/stats/owner-load", () => ({ loadOwnerStats: (...a: unknown[]) => m.load(...a) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => {
      const rows = { data: [{ name: "Sto 1", token: "t1" }], error: null };
      const venue = { data: { name: "Lokal", logo_url: m.logoPath }, error: null };
      const q = { select: () => q, eq: () => q, order: async () => rows, maybeSingle: async () => venue };
      return table === "tables" || table === "venues" ? q : null;
    },
  }),
}));

import StatsPage from "@/app/panel/statistika/page";
import { CategoriesManager } from "@/components/panel/categories-manager";
import { QrPdfSection } from "@/components/panel/qr-pdf-section";
import { deleteTable, type TableDeps } from "@/lib/tables/tables";

const SB = "https://abc.supabase.co";
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
const font = new Uint8Array(readFileSync("public/fonts/NotoSans-Regular.ttf"));
const wrap = (ui: React.ReactNode) => <NextIntlClientProvider locale="sr" messages={sr}>{ui}</NextIntlClientProvider>;

afterEach(() => {
  cleanup();
  m.load.mockReset();
  m.logoPath = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("AS-067 JPG kroz formu kategorije", () => {
  it("test_AS_067_category_form_accepts_a_jpg_and_sends_it", async () => {
    URL.createObjectURL = vi.fn(() => "blob:preview");
    URL.revokeObjectURL = vi.fn();
    const uploadImage = vi.fn().mockResolvedValue({ ok: true, url: "u" });
    render(wrap(<CategoriesManager categories={[{ id: "c1", name: "Pića", productCount: 0, imageUrl: null }]} actions={{ create: vi.fn(), rename: vi.fn(), remove: vi.fn(), reorder: vi.fn(), uploadImage }} />));
    fireEvent.click(screen.getByRole("button", { name: "Slika kategorije Pića" }));
    const input = (await screen.findByLabelText("Datoteka slike")) as HTMLInputElement;
    expect(input.accept.split(",")).toContain("image/jpeg"); // birač datoteka nudi JPG
    fireEvent.change(input, { target: { files: [new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], "foto.jpg", { type: "image/jpeg" })] } });
    expect(screen.queryByTestId("category-image-error")).toBeNull();
    expect(await screen.findByTestId("category-image-preview")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj sliku" }));
    await waitFor(() => expect(uploadImage).toHaveBeenCalled());
    expect((uploadImage.mock.calls[0][0].get("file") as File).name).toBe("foto.jpg");
  });
});

describe("AS-150 / AS-153 izbor vlasnika stiže do stranice statistike", () => {
  // Sadržaj zavisi od toga šta je stranica zatražila: izgubljen izbor daje drugačiji sadržaj.
  const fakeLoad = async (_c: unknown, _v: unknown, _today: unknown, best: string, chart: string) => ({
    ok: true,
    data: {
      counts: { today: 0, week: 0, month: 0 },
      serveMinutes: { today: null, week: null, month: null },
      best: [{ productName: `Proizvod za ${best}`, quantity: 1 }],
      chart: [{ start: chart === "month" ? "2026-03-01" : "2026-10-19", orders: 1 }],
    },
  });
  const page = async (sp: { period?: string; chart?: string }) => {
    m.load.mockImplementation(fakeLoad);
    render(wrap(await resolveAsync(StatsPage({ searchParams: Promise.resolve(sp) }))));
  };

  it("test_AS_150_chosen_period_changes_the_best_sellers_on_the_page", async () => {
    await page({ period: "prev_month" });
    expect(screen.getByTestId("stats-best-list")).toHaveTextContent("Proizvod za prev_month");
    expect(screen.getByTestId("stats-period-prev_month")).toHaveAttribute("aria-current", "true");
  });
  it("test_AS_153_chosen_monthly_chart_changes_the_bars_on_the_page", async () => {
    await page({ chart: "month" });
    expect(screen.getByTestId("stats-bar")).toHaveAttribute("data-start", "2026-03-01");
    expect(screen.getByTestId("stats-bar-date")).toHaveTextContent("03.26");
    expect(screen.getByTestId("stats-chart-month")).toHaveAttribute("aria-current", "true");
  });
});

describe("AS-185 logo lokala od baze do kartice u PDF-u", () => {
  const WEBP = Uint8Array.from([..."RIFF\0\0\0\0WEBP"].map((c) => c.charCodeAt(0)));

  it("test_AS_185_stored_webp_logo_is_converted_and_drawn_on_the_card", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", SB);
    m.logoPath = "11111111-1111-4111-8111-111111111111/logo/22222222-2222-4222-8222-222222222222.webp";
    const fetched: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => {
      fetched.push(String(u));
      const body = String(u).includes("NotoSans") ? font : WEBP;
      return { ok: true, arrayBuffer: async () => Uint8Array.from(body).buffer };
    }));
    // jsdom nema canvas: dekodiranje i crtanje su lažni, ali pravi webpToPng mora da ih pozove i vrati PNG
    const bitmap = { width: 1, height: 1 };
    const decode = vi.fn(async (b: Blob) => (expect(b.type).toBe("image/webp"), bitmap));
    vi.stubGlobal("createImageBitmap", decode);
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as never);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((cb, type) => {
      expect(type).toBe("image/png");
      cb({ arrayBuffer: async () => Uint8Array.from(PNG).buffer } as Blob);
    });
    let pdf: Blob | undefined;
    URL.createObjectURL = vi.fn((b: Blob | MediaSource) => ((pdf = b as Blob), "blob:x"));
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(wrap(await QrPdfSection()));
    fireEvent.click(screen.getByTestId("qr-pdf-download"));
    await waitFor(() => expect(pdf).toBeDefined(), { timeout: 20_000 });

    expect(fetched).toContain(`${SB}/storage/v1/object/public/venue-images/${m.logoPath}`);
    expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0);
    const bytes = await new Promise<ArrayBuffer>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as ArrayBuffer);
      r.readAsArrayBuffer(pdf!);
    });
    expect(await pdfImages(new Uint8Array(bytes))).toHaveLength(1);
    expect(screen.queryByTestId("qr-pdf-logo-notice")).toBeNull();
  });
});

describe("AS-182 greška okidača u trenutku brisanja stola", () => {
  it("test_AS_182_delete_table_maps_the_database_sqlstate_QR182_to_the_reason_shown_to_the_owner", async () => {
    // Doslovno "QR182" (kod iz migracije), ne konstanta iz aplikacije: razilaženje mora da obori test.
    const deps: TableDeps = {
      actor: async () => ({ venueId: "v1" }),
      existingNumbers: async () => [],
      insert: vi.fn(),
      rename: vi.fn(),
      setActive: vi.fn(),
      activeOrderCount: async () => 0,
      remove: async () => ({ data: null, error: { code: "QR182", message: "bilo šta" } }),
    };
    expect(await deleteTable(deps, { id: "22222222-2222-4222-8222-222222222222" })).toEqual({ ok: false, error: "hasActiveOrders" });
    const migration = readFileSync("supabase/migrations/20261231310000_table_delete_sqlstate.sql", "utf8");
    expect(migration).toContain("errcode = 'QR182'");
  });
});
