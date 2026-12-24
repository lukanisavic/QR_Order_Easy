import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  revalidate: vi.fn(),
  sentry: vi.fn(),
  removed: [] as string[][],
  updates: [] as unknown[],
  throwOnCreate: false,
  updateErr: null as unknown,
  existing: { data: { id: "c", image_url: "http://x/venue-images/v1/categories/old.png" } as unknown, error: null as unknown },
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: m.sentry, captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (m.throwOnCreate) throw new Error("net");
    return {
      storage: { from: () => ({ remove: async (p: string[]) => (m.removed.push(p), { data: null, error: null }), getPublicUrl: () => ({ data: { publicUrl: "u" } }), upload: async () => ({ error: null }) }) },
      from: () => ({
        select: () => {
          const q: Record<string, unknown> = { eq: () => q, maybeSingle: async () => m.existing };
          return q;
        },
        update: (arg: unknown) => {
          m.updates.push(arg);
          const q: Record<string, unknown> = { eq: () => q, select: async () => ({ data: m.updateErr ? null : [{ id: "c" }], error: m.updateErr }) };
          return q;
        },
      }),
    };
  },
}));
import { selectGalleryImageAction } from "@/app/panel/kategorije/image-action";

const ID = "11111111-1111-4111-8111-111111111111";
beforeEach(() => {
  vi.clearAllMocks();
  m.removed = [];
  m.updates = [];
  m.throwOnCreate = false;
  m.updateErr = null;
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
  m.existing = { data: { id: "c", image_url: "http://x/venue-images/v1/categories/old.png" }, error: null };
});

describe("selectGalleryImageAction", () => {
  it("test_AS_068_owner_selects_gallery_image_old_upload_removed_and_revalidated", async () => {
    const r = await selectGalleryImageAction({ categoryId: ID, key: "kafa" });
    expect(r.ok).toBe(true);
    expect(m.updates).toHaveLength(1);
    expect(m.removed).toEqual([["v1/categories/old.png"]]);
    expect(m.revalidate).toHaveBeenCalledWith("/panel/kategorije");
  });
  it("test_AS_068_failure_unknown_key_and_non_owner_change_nothing", async () => {
    expect(await selectGalleryImageAction({ categoryId: ID, key: "nema-takve" })).toEqual({ ok: false, error: "invalidInput" });
    expect(await selectGalleryImageAction(undefined as never)).toEqual({ ok: false, error: "invalidInput" });
    m.access = { kind: "allowed", role: "staff", venueId: "v1" };
    expect(await selectGalleryImageAction({ categoryId: ID, key: "kafa" })).toEqual({ ok: false, error: "forbidden" });
    expect(m.updates).toEqual([]);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_068_failure_db_error_and_network_error_reported_to_sentry", async () => {
    m.updateErr = new Error("db");
    expect(await selectGalleryImageAction({ categoryId: ID, key: "kafa" })).toEqual({ ok: false, error: "generic" });
    m.throwOnCreate = true;
    expect(await selectGalleryImageAction({ categoryId: ID, key: "kafa" })).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalledTimes(2);
  });
  it("test_AS_068_failure_lookup_error_is_generic_and_url_without_bucket_marker_not_removed", async () => {
    m.existing = { data: { id: "c", image_url: "http://elsewhere/img.png" }, error: null };
    expect((await selectGalleryImageAction({ categoryId: ID, key: "kafa" })).ok).toBe(true);
    expect(m.removed).toEqual([]);
    m.existing = { data: null, error: new Error("x") };
    expect(await selectGalleryImageAction({ categoryId: ID, key: "kafa" })).toEqual({ ok: false, error: "generic" });
  });
});
