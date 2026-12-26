/**
 * F161: stvarni fetchGuestMenu i stranica /m/[token] sa lažnim Supabase klijentom.
 * AS-087: ispravan token prikazuje meni i naziv stola; greška RPC-a nikad ne smije izgledati kao „nije pronađen“.
 * AS-094: nepostojeći token (null iz RPC-a) prikazuje „QR kod nije pronađen“.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { gt } from "@/lib/guest/t";
import { resolveAsync } from "../helpers/resolve-async";

vi.mock("server-only", () => ({}));
const rpc = vi.fn();
const createClient = vi.fn(() => ({ rpc }));
vi.mock("@supabase/supabase-js", () => ({ createClient: (...a: unknown[]) => (createClient as (...x: unknown[]) => unknown)(...a) }));
const capture = vi.fn();
vi.mock("@sentry/nextjs", () => ({ captureException: (...a: unknown[]) => capture(...a) }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/guest/service-buttons", () => ({ ServiceButtons: () => null }));
vi.mock("@/components/guest/cart/guest-menu-cart", () => ({ GuestMenuCart: ({ header }: { header?: React.ReactNode }) => <div data-testid="cart-stub">{header}</div> }));

const TOKEN = "t".repeat(22);
const menuData = {
  table_id: "tb1", table_name: "Sto 7", table_is_active: true, venue_id: "v1", venue_name: "Kafana Test",
  venue_status: "trial", venue_logo_url: null, venue_brand_color: null,
  categories: [{ id: "c1", name: "Pića", position: 1, image_url: null }],
  products: [],
};

beforeEach(() => {
  vi.resetModules();
  rpc.mockReset();
  capture.mockReset();
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  cleanup();
});

async function renderPage() {
  const { default: Page } = await import("@/app/m/[token]/page");
  // F155: stranica je Suspense + async sadržaj (connection()), pa se async komponente prvo razvijaju
  render(<>{await resolveAsync(await Page({ params: Promise.resolve({ token: TOKEN }) }))}</>);
}

describe("fetchGuestMenu (stvarna funkcija, lažni klijent)", () => {
  it("test_AS_087_fetch_rpc_error_gives_error_state_not_not_found_and_reports", async () => {
    const err = { message: "db down", code: "XX000" };
    rpc.mockResolvedValue({ data: null, error: err });
    const { fetchGuestMenu } = await import("@/lib/guest/fetch");
    const state = await fetchGuestMenu(TOKEN);
    expect(state).toEqual({ kind: "error" });
    expect(state.kind).not.toBe("not_found");
    expect(rpc).toHaveBeenCalledWith("get_guest_menu", { p_token: TOKEN });
    expect(capture).toHaveBeenCalledWith(err, expect.anything());
  });

  it("test_AS_094_fetch_null_result_is_not_found_and_not_reported", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    const { fetchGuestMenu } = await import("@/lib/guest/fetch");
    expect(await fetchGuestMenu(TOKEN)).toEqual({ kind: "not_found" });
    expect(capture).not.toHaveBeenCalled();
  });

  it("test_AS_087_fetch_valid_result_is_menu_with_table_name", async () => {
    rpc.mockResolvedValue({ data: menuData, error: null });
    const { fetchGuestMenu } = await import("@/lib/guest/fetch");
    const state = await fetchGuestMenu(TOKEN);
    expect(state.kind).toBe("menu");
    if (state.kind === "menu") expect(state.data.table_name).toBe("Sto 7");
  });
});

describe("stranica /m/[token] (stvarna stranica, lažni klijent)", () => {
  it("test_AS_087_page_rpc_error_shows_load_error_and_never_not_found", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "timeout" } });
    await renderPage();
    expect(screen.getByTestId("guest-load-error")).toBeInTheDocument();
    expect(screen.getByText(gt("loadError"))).toBeInTheDocument();
    expect(screen.queryByTestId("guest-not-found")).toBeNull();
    expect(screen.queryByText(gt("notFoundTitle"))).toBeNull();
  });

  it("test_AS_094_page_nonexistent_token_shows_not_found", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await renderPage();
    expect(screen.getByTestId("guest-not-found")).toBeInTheDocument();
    expect(screen.getByText(gt("notFoundTitle"))).toBeInTheDocument();
    expect(screen.queryByTestId("guest-load-error")).toBeNull();
  });

  it("test_AS_087_page_valid_token_shows_menu_venue_and_table_name", async () => {
    rpc.mockResolvedValue({ data: menuData, error: null });
    await renderPage();
    expect(screen.getByTestId("guest-menu")).toBeInTheDocument();
    expect(screen.getByText(/Kafana Test/)).toBeInTheDocument();
    expect(screen.getByText(/Sto 7/)).toBeInTheDocument();
    expect(screen.queryByTestId("guest-not-found")).toBeNull();
  });
});
