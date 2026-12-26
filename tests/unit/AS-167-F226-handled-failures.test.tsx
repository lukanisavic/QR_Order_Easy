// F226 (AS-167): svaki obrađen kvar (baza, Storage, auth, realtime) stiže u Sentry, uz opštu grešku i bez korisničkog unosa;
// očekivani ishodi (pogrešna lozinka, zauzeto ime, odbijen pristup, uređaj bez mreže) ne stižu.
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

type Result = { data?: unknown; error?: unknown; count?: number | null };
type Handlers = { onState: (s: "connected" | "disconnected") => void };

const m = vi.hoisted(() => ({
  capture: vi.fn(),
  flush: vi.fn(),
  after: vi.fn(),
  client: null as unknown,
  handlers: { current: null as unknown },
  session: { access_token: "tok" } as { access_token: string } | null,
}));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture, captureMessage: vi.fn(), flush: m.flush }));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: m.after }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); }, redirect: vi.fn(), useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (k: string) => k, getLocale: async () => "sr" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => m.client }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => m.client }));
vi.mock("@/lib/auth/venue-access.server", () => ({
  getVenueAccess: async () => ({ kind: "allowed", role: "owner", venueId: VENUE }),
  requireRole: async () => ({ kind: "superadmin" }),
}));
vi.mock("@/lib/realtime/orders-channel", async (orig) => ({
  ...(await orig<typeof import("@/lib/realtime/orders-channel")>()),
  subscribeToVenueOrders: (_c: unknown, _v: string, handlers: unknown) => {
    m.handlers.current = handlers;
    return { unsubscribe: () => {} };
  },
}));
vi.mock("@/lib/staff/orders-query", () => ({ fetchActiveOrders: vi.fn(async () => []), fetchOrderById: vi.fn() }));

import AdminResetPasswordPage from "@/app/admin/lokali/[id]/lozinka/page";
import { changePasswordAction } from "@/app/nalog/actions";
import { setProductUnavailableAction, resolveRequestAction } from "@/app/osoblje/actions";
import { categoryProductCountAction } from "@/app/panel/kategorije/actions";
import { createProductAction } from "@/app/panel/proizvodi/actions";
import { confirmVenueLogoAction } from "@/app/panel/podesavanja/actions";
import { GlobalStats } from "@/components/admin/global-stats";
import { VenueMenuSection } from "@/components/admin/venue-menu-section";
import { CategoriesSection } from "@/components/panel/categories-section";
import { HomeTitle } from "@/components/panel/home-title";
import { ProductsSection } from "@/components/panel/products-section";
import { QrPdfExport } from "@/components/panel/qr-pdf-export";
import { QrPdfSection } from "@/components/panel/qr-pdf-section";
import { StaffSection } from "@/components/panel/staff-section";
import { TableQr } from "@/components/panel/table-qr";
import { TablesManager } from "@/components/panel/tables-manager";
import { TablesSection } from "@/components/panel/tables-section";
import { TrialBanner } from "@/components/panel/trial-banner";
import { useActiveOrderCount } from "@/components/panel/use-active-order-count";
import { VenueSettingsSection } from "@/components/panel/venue-settings-section";
import { StaffOrdersProvider } from "@/components/staff/staff-orders-provider";
import { registerOwner } from "@/lib/auth/register-owner";
import { createStaff } from "@/lib/auth/staff";
import { uploadCategoryImageDirect } from "@/lib/menu/category-image-client";
import { buildImageDeps } from "@/lib/menu/image-deps";
import { reportFailure } from "@/lib/report-failure";
import { advanceOrder } from "@/lib/staff/order-actions";
import { uploadLogoDirect } from "@/lib/venue/logo-client";
import { removeVenueLogo } from "@/lib/venue/settings";

const VENUE = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const SECRET = "Lozinka-F226-tajna";
const EMAIL = "gost.f226@example.test";

/** Lažni Supabase: svaki lanac upita se razrješava po (tabela ili rpc, izabrane kolone / radnja). */
function db(answer: (table: string, ops: string) => Result, extra: Record<string, unknown> = {}) {
  const chain = (table: string) => {
    let ops = "";
    const q: unknown = new Proxy({}, {
      get: (_t, prop: string) =>
        prop === "then"
          ? (res: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null, ...answer(table, ops) }).then(res)
          : (...args: unknown[]) => {
              ops += `.${prop}(${typeof args[0] === "string" ? args[0] : ""})`;
              return q;
            },
    });
    return q;
  };
  return { from: chain, rpc: (name: string) => chain(name), ...extra };
}
/** Greška baze čija poruka i detalji nose korisnički unos: ne smiju stići Sentry-ju. */
const dbError = () => ({ code: "XX000", message: `boom ${SECRET}`, details: `Key (email)=(${EMAIL})` });
const down = () => db(() => ({ error: dbError() }));
const failing = (table: string, ok: unknown = []) => db((t) => (t === table ? { error: dbError() } : { data: ok }));

const reported = () => m.capture.mock.calls.map((c) => (c[0] as Error).message);
const sent = () => JSON.stringify(m.capture.mock.calls.map((c) => [(c[0] as Error).message, c[1]]));
function expectClean() {
  for (const secret of [SECRET, EMAIL]) expect(sent()).not.toContain(secret);
}
const intl = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="sr" messages={sr}>{ui}</NextIntlClientProvider>);
const online = (value: boolean) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);

beforeEach(() => {
  m.capture.mockReset();
  m.flush.mockReset();
  m.after.mockReset();
  m.client = down();
  m.handlers.current = null;
  m.session = { access_token: "tok" };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("AS-167 F226 reportFailure", () => {
  it("test_AS_167_report_failure_flushes_after_the_response", async () => {
    reportFailure("x: failed", dbError());
    expect(m.after).toHaveBeenCalledTimes(1);
    await (m.after.mock.calls[0][0] as () => unknown)();
    expect(m.flush).toHaveBeenCalledWith(2000);
    expectClean();
  });
});

describe("AS-167 F226 serverske sekcije", () => {
  it.each([
    ["categories", () => CategoriesSection(), "categories", "panel: categories load failed"],
    ["products_categories", () => ProductsSection(), "categories", "panel: products load failed"],
    ["products", () => ProductsSection(), "products", "panel: products load failed"],
    ["tables", () => TablesSection(), "tables", "panel: tables load failed"],
    ["tables_venue_name", () => TablesSection(), "venues", "panel: venue name load failed"],
    ["staff", () => StaffSection(), "profiles", "panel: staff load failed"],
    ["venue_settings", () => VenueSettingsSection(), "venues", "panel: venue settings load failed"],
    ["trial_banner", () => TrialBanner(), "venues", "panel: trial state load failed"],
    ["home_title", () => HomeTitle(), "venues", "panel: venue name load failed"],
    ["qr_pdf_tables", () => QrPdfSection(), "tables", "QR PDF: upit stolova nije uspio"],
    ["qr_pdf_venue", () => QrPdfSection(), "venues", "QR PDF: venue load failed"],
    ["admin_menu_venue", () => VenueMenuSection({ venueId: ID }), "venues", "admin menu: venue lookup failed"],
    ["admin_menu_products", () => VenueMenuSection({ venueId: ID }), "products", "admin menu: load failed"],
    ["global_stats", () => GlobalStats(), "admin_platform_stats", "admin: global stats failed"],
  ])("test_AS_167_section_%s_database_failure_is_reported", async (_n, section, table, message) => {
    m.client = failing(table, table === "venues" ? [] : { id: ID, name: "L" });
    await section();
    expect(reported()).toEqual([message]);
    expectClean();
  });

  it.each(["venues", "profiles"])("test_AS_167_admin_password_page_%s_failure_shows_load_error_not_missing_owner", async (table) => {
    m.client = failing(table, { id: ID, name: "L", username: "u" });
    // Page -> PageGuard -> Content(params)
    const guard = AdminResetPasswordPage({ params: Promise.resolve({ id: ID }) }) as React.ReactElement<{ children: React.ReactElement<{ params: Promise<{ id: string }> }> }>;
    const content = guard.props.children;
    render((await (content.type as (p: unknown) => Promise<React.ReactElement>)(content.props)));
    expect(screen.getByTestId("admin-reset-password-error")).toBeInTheDocument();
    expect(screen.queryByTestId("no-owner")).toBeNull();
    expect(reported()).toEqual(["admin password reset: load failed"]);
    expectClean();
  });
});

describe("AS-167 F226 promjena lozinke", () => {
  const form = () => {
    const f = new FormData();
    f.set("currentPassword", SECRET);
    f.set("newPassword", `${SECRET}-2`);
    f.set("confirmPassword", `${SECRET}-2`);
    return f;
  };
  const user = { data: { user: { id: "u", email: EMAIL } }, error: null };
  const auth = (o: { getUser?: unknown; verify?: unknown; update?: unknown }) =>
    db(() => ({}), {
      auth: {
        getUser: async () => o.getUser ?? user,
        signInWithPassword: async () => ({ error: o.verify ?? null }),
        updateUser: async () => ({ error: o.update ?? null }),
        signOut: async () => ({ error: null }),
      },
    });

  it.each([
    ["verify_500", { verify: new AuthApiError(`x ${EMAIL}`, 500, "unexpected_failure") }],
    ["verify_network", { verify: new AuthRetryableFetchError("fetch failed", 0) }],
    ["update_500", { update: new AuthApiError(`x ${SECRET}`, 500, "unexpected_failure") }],
    ["get_user_outage", { getUser: { data: { user: null }, error: new AuthRetryableFetchError("fetch failed", 0) } }],
  ])("test_AS_167_change_password_%s_is_generic_and_reported", async (_n, o) => {
    m.client = auth(o);
    expect(await changePasswordAction(null, form())).toEqual({ ok: false, error: "generic" });
    expect(reported()).toHaveLength(1);
    expect(reported()[0]).toMatch(/^password change/);
    expectClean();
  });

  it.each([
    ["wrong_password", { verify: new AuthApiError("bad", 400, "invalid_credentials") }],
    ["rate_limited", { verify: new AuthApiError("slow", 429, "over_request_rate_limit") }],
    ["same_password", { update: new AuthApiError("same", 422, "same_password") }],
  ])("test_AS_167_change_password_%s_is_not_reported", async (_n, o) => {
    m.client = auth(o);
    expect((await changePasswordAction(null, form())).ok).toBe(false);
    expect(m.capture).not.toHaveBeenCalled();
  });
});

const file = () => new File([new Uint8Array([1, 2, 3])], `${EMAIL}.png`, { type: "image/png" });
const storageError = (statusCode: string, message = `upload ${SECRET}`) => ({ name: "StorageApiError", status: Number(statusCode), statusCode, message });
const uploads = [
  {
    name: "category",
    run: (o: { upload?: unknown; confirm?: () => Promise<never> }) => {
      const fd = new FormData();
      fd.set("categoryId", ID);
      fd.set("file", file());
      return uploadCategoryImageDirect(
        { compress: async (f) => ({ ok: true, blob: f }), storageUpload: async () => ({ error: (o.upload ?? null) as never }), confirm: o.confirm ?? (async () => ({ ok: true, url: "u" })), newId: () => ID },
        VENUE,
        fd,
      );
    },
    upload: "category image upload failed",
    confirm: "category image confirm failed",
  },
  {
    name: "logo",
    run: (o: { upload?: unknown; confirm?: () => Promise<never> }) =>
      uploadLogoDirect(
        { compress: async (f) => ({ ok: true, blob: f }), storageUpload: async () => ({ error: (o.upload ?? null) as never }), confirm: o.confirm ?? (async () => ({ ok: true, url: "u" })), newId: () => ID },
        VENUE,
        file(),
      ),
    upload: "venue logo upload failed",
    confirm: "venue logo confirm failed",
  },
];

describe.each(uploads)("AS-167 F226 otpremanje ($name)", ({ run, upload, confirm, name }) => {
  it(`test_AS_167_${name}_storage_upload_failure_is_reported_without_user_input`, async () => {
    expect(await run({ upload: storageError("500") })).toEqual({ ok: false, error: "generic" });
    expect(reported()).toEqual([upload]);
    expectClean();
  });

  it(`test_AS_167_${name}_lost_confirmation_is_reported`, async () => {
    expect(await run({ confirm: () => Promise.reject(new TypeError(`Failed to fetch ${SECRET}`)) })).toEqual({ ok: false, error: "generic" });
    expect(reported()).toEqual([confirm]);
    expectClean();
  });

  it(`test_AS_167_${name}_refused_upload_and_offline_device_are_not_reported`, async () => {
    expect(await run({ upload: storageError("403") })).toEqual({ ok: false, error: "forbidden" });
    online(false);
    expect(await run({ upload: { message: "Failed to fetch" } })).toEqual({ ok: false, error: "generic" });
    expect(m.capture).not.toHaveBeenCalled();
  });
});

describe("AS-167 F226 QR u pregledniku", () => {
  it("test_AS_167_qr_pdf_creation_failure_is_reported", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    intl(<QrPdfExport tables={[{ name: SECRET, token: "t".repeat(22) }]} logoUrl={null} />);
    fireEvent.click(screen.getByTestId("qr-pdf-download"));
    await waitFor(() => expect(screen.getByTestId("qr-pdf-error")).toBeInTheDocument());
    expect(reported()).toEqual(["QR PDF: creation failed"]);
    expectClean();
  });

  it("test_AS_167_qr_png_creation_failure_is_reported", async () => {
    const qr = await import("@/lib/qr/qr");
    vi.spyOn(qr, "qrPngDataUrl").mockRejectedValue(new Error(SECRET));
    intl(<TableQr token={"t".repeat(22)} name={SECRET} />);
    fireEvent.click(await screen.findByTestId("table-qr-download"));
    await waitFor(() => expect(reported()).toEqual(["QR PNG: creation failed"]));
    expectClean();
  });

  it("test_AS_167_failed_server_action_call_is_reported_and_shows_generic_error", async () => {
    const fail = vi.fn(async () => Promise.reject(new Error(`action ${SECRET}`)));
    intl(<TablesManager tables={[]} actions={{ add: fail, rename: fail, remove: fail, setActive: fail }} />);
    fireEvent.click(screen.getByRole("button", { name: sr.PanelTables.addOne }));
    await waitFor(() => expect(reported()).toEqual(["panel: action call failed"]));
    expectClean();
  });
});

describe("AS-167 F226 broj aktivnih porudžbina", () => {
  const tick = () => act(async () => void (await vi.advanceTimersByTimeAsync(30_000)));

  it("test_AS_167_active_count_poll_reports_a_lasting_database_failure_once", async () => {
    vi.useFakeTimers();
    renderHook(() => useActiveOrderCount(VENUE, 3, "/panel"));
    await act(async () => void (await vi.advanceTimersByTimeAsync(0)));
    expect(m.capture).not.toHaveBeenCalled(); // jedan promašaj je prolazan
    await tick();
    await tick();
    await tick();
    expect(reported()).toEqual(["panel: active order count keeps failing"]);
    expectClean();
  });

  it("test_AS_167_active_count_poll_without_network_is_not_reported", async () => {
    vi.useFakeTimers();
    online(false);
    renderHook(() => useActiveOrderCount(VENUE, 3, "/panel"));
    await tick();
    await tick();
    expect(m.capture).not.toHaveBeenCalled();
  });
});

describe("AS-167 F226 realtime kanal koji ostaje prekinut", () => {
  async function start() {
    vi.useFakeTimers();
    m.client = db(() => ({ data: [] }), {
      auth: { getSession: async () => ({ data: { session: m.session }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
      realtime: { setAuth: async () => {} },
    });
    intl(<StaffOrdersProvider venueId={VENUE} initialOrders={[]} initialRequests={[]}>x</StaffOrdersProvider>);
    await pass(0);
    return (s: "connected" | "disconnected") => act(async () => (m.handlers.current as Handlers).onState(s));
  }
  const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
  const channelReports = () => reported().filter((r) => r.startsWith("realtime:"));

  it("test_AS_167_channel_down_for_a_minute_is_reported_once_per_outage", async () => {
    const state = await start();
    await state("disconnected");
    await pass(50_000);
    expect(channelReports()).toHaveLength(0);
    await pass(200_000);
    expect(channelReports()).toEqual(["realtime: orders channel stays down"]);
    await state("connected");
    await state("disconnected");
    await pass(60_000);
    expect(channelReports()).toHaveLength(2);
  });

  it("test_AS_167_short_interruption_offline_hidden_or_signed_out_is_not_reported", async () => {
    const state = await start();
    await state("disconnected");
    await pass(40_000);
    await state("connected");
    await pass(120_000);
    await state("disconnected");
    const net = online(false);
    await pass(300_000);
    net.mockReturnValue(true);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    await pass(300_000);
    hidden.mockReturnValue(false);
    await pass(40_000);
    expect(channelReports()).toHaveLength(0);
    cleanup();
    m.session = null;
    await start();
    await pass(300_000);
    expect(channelReports()).toHaveLength(0);
  });
});

describe("AS-167 F226 kvar baze daje opštu grešku", () => {
  it("test_AS_167_product_category_check_failure_is_generic_not_not_found", async () => {
    m.client = failing("categories");
    expect(await createProductAction({ categoryId: ID, name: SECRET, description: "", price: "1" })).toEqual({ ok: false, error: "generic" });
    expect(reported()).toContain("product: category check failed");
    expectClean();
  });

  it("test_AS_167_product_count_failure_is_reported", async () => {
    expect(await categoryProductCountAction(ID)).toBeNull();
    expect(reported()).toEqual(["category: product count failed"]);
    expectClean();
  });

  it("test_AS_167_unread_service_request_after_resolve_is_generic_and_reported", async () => {
    m.client = db((_t, ops) => (ops.includes(".update(") ? { data: [] } : { error: dbError() }));
    expect(await resolveRequestAction(ID)).toEqual({ ok: false, error: "generic" });
    expect(reported()).toContain("service request reload failed");
    expectClean();
  });

  it("test_AS_167_failed_order_reload_after_status_change_is_reported", async () => {
    const report = vi.fn();
    const r = await advanceOrder(
      { actor: async () => ({ venueId: VENUE }), setStatus: async () => ({ data: { ok: true }, error: null }), fetchOrder: async () => Promise.reject(new Error("x")), reportError: report },
      { orderId: ID, to: "served" },
    );
    expect(r).toEqual({ ok: true, order: null });
    expect(report).toHaveBeenCalledTimes(1);
  });

  it("test_AS_167_availability_failure_is_reported", async () => {
    expect(await setProductUnavailableAction(ID, true)).toEqual({ ok: false, error: "generic" });
  });

  const admin = (rpc: Result, deleteError: unknown = null) =>
    db((t) => (t.startsWith("orphan") ? rpc : {}), {
      auth: { admin: { createUser: async () => ({ data: { user: null }, error: { code: "email_exists" } }), deleteUser: async () => ({ error: deleteError }) } },
    }) as never;
  const raw = { username: "konobar", password: SECRET, email: EMAIL, venueName: "Lokal" };

  it.each([
    ["staff", (a: never) => createStaff(a, { venueId: VENUE }, raw), "usernameTaken", "staff: orphan lookup failed"],
    ["registration", (a: never) => registerOwner(a, raw), "emailTaken", "registration: orphan lookup failed"],
  ])("test_AS_167_%s_orphan_lookup_failure_is_generic_not_taken", async (_n, run, taken, message) => {
    expect(await run(admin({ error: dbError() }))).toEqual({ ok: false, error: "generic" });
    expect(reported()).toEqual([message]);
    expectClean();
    m.capture.mockReset();
    expect(await run(admin({ data: ID }, { status: 500 }))).toEqual({ ok: false, error: "generic" });
    expect(m.capture).toHaveBeenCalled();
    m.capture.mockReset();
    expect(await run(admin({ data: null }))).toMatchObject({ error: taken });
    expect(m.capture).not.toHaveBeenCalled();
  });

  it("test_AS_167_logo_removal_reports_failed_old_logo_read", async () => {
    const report = vi.fn();
    await removeVenueLogo({
      actor: async () => ({ venueId: VENUE }),
      currentUrl: async () => Promise.reject(new Error("db")),
      setLogoUrl: async () => ({ data: [{ id: VENUE }], error: null }),
      reportError: report,
    } as never);
    expect(report).toHaveBeenCalledTimes(1);
  });

  const storage = (error: unknown) => db(() => ({ data: [] }), { storage: { from: () => ({ download: async () => ({ data: null, error }) }) } });

  it("test_AS_167_logo_download_outage_is_generic_and_reported", async () => {
    m.client = storage(storageError("500"));
    expect(await confirmVenueLogoAction({ path: `${VENUE}/logo/${ID}.png` })).toEqual({ ok: false, error: "generic" });
    expect(reported()).toEqual(["venue logo change threw"]);
    expectClean();
  });

  it("test_AS_167_category_image_download_outage_throws_but_missing_file_does_not", async () => {
    const download = (error: unknown) => buildImageDeps(storage(error) as never, async () => null).download("p");
    await expect(download(storageError("500"))).rejects.toBeTruthy();
    await expect(download(storageError("400", "not found"))).resolves.toBeNull();
  });
});
