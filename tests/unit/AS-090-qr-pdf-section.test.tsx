import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  tables: { data: [{ name: "Sto 1", token: "t1" }] as unknown, error: null as unknown },
  calls: [] as [string, string, unknown][],
}));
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
            maybeSingle: async () => ({ data: { logo_url: null }, error: null }),
          };
        },
      }),
    }),
  }),
}));
import { QrPdfSection } from "@/components/panel/qr-pdf-section";

afterEach(() => {
  cleanup();
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
  m.tables = { data: [{ name: "Sto 1", token: "t1" }], error: null };
  m.calls = [];
});

describe("QrPdfSection", () => {
  it("test_AS_090_reads_only_active_tables_of_own_venue", async () => {
    render(<NextIntlClientProvider locale="sr" messages={sr}>{await QrPdfSection()}</NextIntlClientProvider>);
    expect(m.calls).toContainEqual(["tables", "venue_id", "v1"]);
    expect(m.calls).toContainEqual(["tables", "is_active", true]);
    expect(m.calls).toContainEqual(["venues", "id", "v1"]);
    expect(screen.getByTestId("qr-pdf-download")).toBeInTheDocument();
  });
  it("test_AS_090_failure_not_allowed_or_load_error_renders_nothing", async () => {
    m.access = { kind: "anonymous" };
    expect(await QrPdfSection()).toBeNull();
    expect(m.calls).toHaveLength(0);
    m.access = { kind: "allowed", role: "owner", venueId: "v1" };
    m.tables = { data: null, error: new Error("x") };
    expect(await QrPdfSection()).toBeNull();
  });
});
