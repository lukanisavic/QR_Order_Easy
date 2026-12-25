// F065: Server Actions podešavanja — uloga, venue_id iz sesije, revalidacija, neočekivana greška.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  revalidate: vi.fn(), sentry: vi.fn(), throwClient: false,
  eqs: [] as [string, unknown][], payloads: [] as unknown[], removed: [] as string[][], bytes: null as Uint8Array | null,
  currentLogo: null as string | null,
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: m.sentry, captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (m.throwClient) throw new Error("net");
    return {
      storage: { from: () => ({
        download: async () => (m.bytes ? { data: new Blob([m.bytes as BlobPart]), error: null } : { data: null, error: new Error("x") }),
        getPublicUrl: (p: string) => ({ data: { publicUrl: `http://x/venue-images/${p}` } }),
        remove: async (p: string[]) => void m.removed.push(p),
      }) },
      from: () => ({
        select: () => { const q: Record<string, unknown> = { eq: () => q, maybeSingle: async () => ({ data: { logo_url: m.currentLogo }, error: null }) }; return q; },
        update: (row: unknown) => {
          m.payloads.push(row);
          if (row && typeof row === "object" && "logo_url" in row) m.currentLogo = (row as { logo_url: string | null }).logo_url;
          const q: Record<string, unknown> = { eq: (c: string, v: unknown) => { m.eqs.push([c, v]); return q; }, select: async () => ({ data: [{ id: "v1" }], error: null }) };
          return q;
        },
      }),
    };
  },
}));
import { confirmVenueLogoAction, removeVenueLogoAction, updateVenueSettingsAction } from "@/app/panel/podesavanja/actions";

const V = "11111111-1111-4111-8111-111111111111";
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
beforeEach(() => {
  m.access = { kind: "allowed", role: "owner", venueId: V };
  m.throwClient = false; m.bytes = PNG; m.currentLogo = null;
  m.eqs.length = 0; m.payloads.length = 0; m.removed.length = 0;
  m.revalidate.mockReset(); m.sentry.mockReset();
});

describe("F065 akcije", () => {
  it("test_AS_155_owner_update_targets_session_venue_and_revalidates_panel_and_guest", async () => {
    expect(await updateVenueSettingsAction({ name: "Kafić", brandColor: "#112233", venue_id: "tudji", id: "tudji" })).toEqual({ ok: true });
    expect(m.payloads).toEqual([{ name: "Kafić", brand_color: "#112233" }]);
    expect(m.eqs).toEqual([["id", V]]);
    expect(m.revalidate).toHaveBeenCalledWith("/panel/podesavanja");
    expect(m.revalidate).toHaveBeenCalledWith("/m", "layout");
  });
  it("test_AS_155_staff_anonymous_and_blocked_cannot_update_anything", async () => {
    for (const a of [{ kind: "allowed", role: "staff", venueId: V }, { kind: "anonymous" }, { kind: "blocked" }]) {
      m.access = a;
      expect(await updateVenueSettingsAction({ name: "X" })).toEqual({ ok: false, error: "forbidden" });
      expect(await confirmVenueLogoAction({ path: `${V}/logo/22222222-2222-4222-8222-222222222222.png` })).toEqual({ ok: false, error: "forbidden" });
      expect(await removeVenueLogoAction()).toEqual({ ok: false, error: "forbidden" });
    }
    expect(m.payloads).toEqual([]);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_155_network_failure_returns_generic_and_reports_to_sentry", async () => {
    m.throwClient = true;
    expect(await updateVenueSettingsAction({ name: "X" })).toEqual({ ok: false, error: "generic" });
    expect(await confirmVenueLogoAction({ path: "p" })).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalledTimes(2);
  });
  it("test_AS_156_confirm_logo_writes_only_logo_url_and_removes_old_object", async () => {
    m.currentLogo = `http://x/venue-images/${V}/logo/old.png`;
    const path = `${V}/logo/22222222-2222-4222-8222-222222222222.png`;
    expect(await confirmVenueLogoAction({ path })).toEqual({ ok: true, url: `http://x/venue-images/${path}` });
    expect(m.payloads).toEqual([{ logo_url: path }]);
    expect(m.eqs).toEqual([["id", V]]);
    expect(m.removed).toEqual([[`${V}/logo/old.png`]]);
    expect(m.revalidate).toHaveBeenCalledWith("/panel/podesavanja");
  });
  it("test_AS_156_other_venue_path_or_fake_image_rejected_without_db_write", async () => {
    expect(await confirmVenueLogoAction({ path: `33333333-3333-4333-8333-333333333333/logo/22222222-2222-4222-8222-222222222222.png` })).toEqual({ ok: false, error: "forbidden" });
    m.bytes = new TextEncoder().encode("<html>");
    expect(await confirmVenueLogoAction({ path: `${V}/logo/22222222-2222-4222-8222-222222222222.png` })).toEqual({ ok: false, error: "imageBadType" });
    expect(m.payloads).toEqual([]);
  });
  it("test_AS_156_remove_logo_clears_url", async () => {
    m.currentLogo = `http://x/venue-images/${V}/logo/a.png`;
    expect(await removeVenueLogoAction()).toEqual({ ok: true, url: null });
    expect(m.payloads).toEqual([{ logo_url: null }]);
    expect(m.removed).toEqual([[`${V}/logo/a.png`]]);
  });
});
