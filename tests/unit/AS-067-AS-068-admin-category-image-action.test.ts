import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "superadmin" } as Record<string, unknown>,
  revalidate: vi.fn(),
  updates: [] as { eq: [string, unknown][]; patch: unknown }[],
  bytes: null as Uint8Array | null,
  removed: [] as string[][],
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    storage: {
      from: () => ({
        download: async () => (m.bytes ? { data: new Blob([m.bytes as BlobPart]), error: null } : { data: null, error: new Error("nema") }),
        getPublicUrl: (p: string) => ({ data: { publicUrl: `http://x/venue-images/${p}` } }),
        remove: async (p: string[]) => (m.removed.push(p), { data: null, error: null }),
      }),
    },
    from: () => ({
      select: () => {
        const q: Record<string, unknown> = { eq: () => q, maybeSingle: async () => ({ data: { id: "c", image_url: null }, error: null }) };
        return q;
      },
      update: (patch: unknown) => {
        const rec = { eq: [] as [string, unknown][], patch };
        m.updates.push(rec);
        const q: Record<string, unknown> = {
          eq: (c: string, v: unknown) => {
            rec.eq.push([c, v]);
            return q;
          },
          select: async () => ({ data: [{ id: "c" }], error: null }),
        };
        return q;
      },
    }),
  }),
}));

import { adminConfirmCategoryImageAction, adminSelectGalleryImageAction } from "@/app/admin/lokali/[id]/meni/image-actions";
import { GALLERY } from "@/lib/menu/gallery";

const V = "22222222-2222-4222-8222-222222222222";
const ID = "11111111-1111-4111-8111-111111111111";
const U = "33333333-3333-4333-8333-333333333333";
const PATH = `${V}/categories/${ID}-${U}.webp`;
const WEBP = Uint8Array.from([...Buffer.from("RIFF"), 1, 0, 0, 0, ...Buffer.from("WEBP")]);
beforeEach(() => {
  vi.clearAllMocks();
  m.updates = [];
  m.removed = [];
  m.bytes = WEBP;
  m.access = { kind: "superadmin" };
});

describe("AS-067 superadmin otprema sliku kategorije u meniju izabranog lokala", () => {
  it("test_AS_067_superadmin_confirms_upload_in_chosen_venue_folder", async () => {
    const r = await adminConfirmCategoryImageAction(V, { categoryId: ID, path: PATH });
    expect(r.ok).toBe(true);
    expect(m.updates[0].eq).toContainEqual(["venue_id", V]);
    expect(m.revalidate).toHaveBeenCalledWith(`/admin/lokali/${V}/meni`);
  });
  it("test_AS_067_owner_staff_and_anonymous_cannot_use_admin_upload", async () => {
    for (const a of [{ kind: "allowed", role: "owner", venueId: V }, { kind: "allowed", role: "staff", venueId: V }, { kind: "anonymous" }]) {
      m.access = a;
      expect(await adminConfirmCategoryImageAction(V, { categoryId: ID, path: PATH })).toEqual({ ok: false, error: "forbidden" });
    }
    expect(m.updates).toEqual([]);
  });
  it("test_AS_067_path_from_another_venue_folder_is_forbidden", async () => {
    const other = "44444444-4444-4444-8444-444444444444";
    expect(await adminConfirmCategoryImageAction(V, { categoryId: ID, path: `${other}/categories/${ID}-${U}.webp` })).toEqual({ ok: false, error: "forbidden" });
    expect(await adminConfirmCategoryImageAction("nije-uuid", { categoryId: ID, path: PATH })).toEqual({ ok: false, error: "forbidden" });
    expect(m.updates).toEqual([]);
  });
  it("test_AS_067_non_image_content_rejected_and_removed", async () => {
    m.bytes = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0, 0]);
    expect(await adminConfirmCategoryImageAction(V, { categoryId: ID, path: PATH })).toEqual({ ok: false, error: "imageBadType" });
    expect(m.removed.flat()).toContain(PATH);
    expect(m.updates).toEqual([]);
  });
});

describe("AS-068 superadmin bira sliku iz galerije za kategoriju izabranog lokala", () => {
  it("test_AS_068_superadmin_selects_gallery_image_scoped_to_venue", async () => {
    const key = GALLERY[0].key;
    const r = await adminSelectGalleryImageAction(V, { categoryId: ID, key });
    expect(r.ok).toBe(true);
    expect(m.updates[0].eq).toContainEqual(["venue_id", V]);
    expect(m.revalidate).toHaveBeenCalledWith(`/admin/lokali/${V}/meni`);
  });
  it("test_AS_068_non_superadmin_forbidden_and_unknown_key_rejected", async () => {
    const key = GALLERY[0].key;
    m.access = { kind: "allowed", role: "owner", venueId: V };
    expect(await adminSelectGalleryImageAction(V, { categoryId: ID, key })).toEqual({ ok: false, error: "forbidden" });
    m.access = { kind: "superadmin" };
    expect(await adminSelectGalleryImageAction(V, { categoryId: ID, key: "http://evil/x.png" })).toEqual({ ok: false, error: "invalidInput" });
    expect(m.updates).toEqual([]);
  });
});
