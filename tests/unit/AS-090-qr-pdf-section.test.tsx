import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  tables: { data: [{ name: "Sto 1", token: "t1" }] as unknown, error: null as unknown },
  calls: [] as [string, string, unknown][],
  sentry: vi.fn(),
}));
const exported = vi.hoisted(() => ({ venueName: undefined as string | undefined }));
vi.mock("@/components/panel/qr-pdf-export", () => ({
  QrPdfExport: (p: { venueName?: string }) => {
    exported.venueName = p.venueName;
    return <button type="button" data-testid="qr-pdf-download" />;
  },
}));
vi.mock("@sentry/nextjs", () => ({ captureMessage: m.sentry, captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => ({
      select: () => ({
        eq: (c: string, v: unknown) => {
          m.calls.push([table, c, v]);
          return {
            eq: (c2: string, v2: unknown) => {
              m.calls.push([table, c2, v2]);
              return { order: async () => m.tables };
            },
            maybeSingle: async () => ({ data: { name: "Kafić Šank", logo_url: null }, error: null }),
          };
        },
      }),
    }),
  }),
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (k: string) => (k === "errors.tablesFailed" ? sr.PanelQrPdf.errors.tablesFailed : k),
}));
import { QrPdfSection } from "@/components/panel/qr-pdf-section";

afterEach(() => {
  cleanup();
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
  m.tables = { data: [{ name: "Sto 1", token: "t1" }], error: null };
  m.calls = [];
  m.sentry.mockClear();
});

describe("QrPdfSection", () => {
  it("test_AS_090_reads_only_active_tables_of_own_venue", async () => {
    render(<NextIntlClientProvider locale="sr" messages={sr}>{await QrPdfSection()}</NextIntlClientProvider>);
    expect(m.calls).toContainEqual(["tables", "venue_id", "v1"]);
    expect(m.calls).toContainEqual(["tables", "is_active", true]);
    expect(m.calls).toContainEqual(["venues", "id", "v1"]);
    expect(screen.getByTestId("qr-pdf-download")).toBeInTheDocument();
    expect(exported.venueName).toBe("Kafić Šank"); // F215: ime lokala ide u adresu na kartici
  });
  it("test_AS_090_failure_not_allowed_or_load_error_renders_nothing", async () => {
    m.access = { kind: "anonymous" };
    expect(await QrPdfSection()).toBeNull();
    expect(m.calls).toHaveLength(0);
    m.access = { kind: "allowed", role: "owner", venueId: "v1" };
  });
  it("test_AS_090_failure_tables_query_error_shows_inline_error_and_reports_to_sentry", async () => {
    m.tables = { data: null, error: new Error("x") };
    render(<NextIntlClientProvider locale="sr" messages={sr}>{await QrPdfSection()}</NextIntlClientProvider>);
    expect(screen.getByTestId("qr-pdf-tables-error")).toHaveTextContent(sr.PanelQrPdf.errors.tablesFailed);
    expect(screen.queryByTestId("qr-pdf-download")).toBeNull();
    expect(m.sentry).toHaveBeenCalled();
  });
});
