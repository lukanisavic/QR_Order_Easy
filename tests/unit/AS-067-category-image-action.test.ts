import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  revalidate: vi.fn(),
  sentry: vi.fn(),
  uploads: [] as string[],
  updates: [] as { eq: [string, unknown][] }[],
  throwOnCreate: false,
  uploadErr: null as unknown,
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: m.sentry, captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (m.throwOnCreate) throw new Error("net");
    return {
      storage: {
        from: () => ({
          upload: async (p: string) => {
            if (m.uploadErr) return { error: m.uploadErr };
            m.uploads.push(p);
            return { error: null };
          },
          getPublicUrl: (p: string) => ({ data: { publicUrl: `http://x/venue-images/${p}` } }),
          remove: async () => ({}),
        }),
      },
      from: () => ({
        select: () => {
          const q: Record<string, unknown> = { eq: () => q, maybeSingle: async () => ({ data: { id: "c", image_url: null }, error: null }) };
          return q;
        },
        update: () => {
          const rec = { eq: [] as [string, unknown][] };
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
    };
  },
}));

import { uploadCategoryImageAction } from "@/app/panel/kategorije/image-action";

const ID = "11111111-1111-4111-8111-111111111111";
const png = () => new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])], "a.png", { type: "image/png" });
const fd = (f: File | null = png(), id = ID) => {
  const x = new FormData();
  x.set("categoryId", id);
  if (f) x.set("file", f);
  return x;
};
beforeEach(() => {
  vi.clearAllMocks();
  m.uploads = [];
  m.updates = [];
  m.throwOnCreate = false;
  m.uploadErr = null;
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
});

describe("AS-067 akcija upload slike kategorije", () => {
  it("test_AS_067_owner_uploads_into_own_venue_folder_and_updates_scoped_by_venue", async () => {
    const r = await uploadCategoryImageAction(fd());
    expect(r.ok).toBe(true);
    expect(m.uploads[0]).toMatch(new RegExp(`^v1/categories/${ID}-.*\\.png$`));
    expect(m.updates[0].eq).toContainEqual(["venue_id", "v1"]);
    expect(m.revalidate).toHaveBeenCalledWith("/panel/kategorije");
  });
  it("test_AS_067_non_owner_forbidden_nothing_uploaded", async () => {
    for (const a of [{ kind: "allowed", role: "staff", venueId: "v1" }, { kind: "anonymous" }]) {
      m.access = a;
      expect(await uploadCategoryImageAction(fd())).toEqual({ ok: false, error: "forbidden" });
    }
    expect(m.uploads).toEqual([]);
    expect(m.updates).toEqual([]);
  });
  it("test_AS_069_oversized_and_wrong_type_rejected_without_side_effects", async () => {
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "b.png", { type: "image/png" });
    expect(await uploadCategoryImageAction(fd(big))).toEqual({ ok: false, error: "imageTooLarge" });
    expect(await uploadCategoryImageAction(fd(new File(["GIF89a"], "a.gif", { type: "image/gif" })))).toEqual({ ok: false, error: "imageBadType" });
    expect(await uploadCategoryImageAction(fd(null))).toEqual({ ok: false, error: "imageRequired" });
    expect(m.uploads).toEqual([]);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_069_storage_failure_and_network_failure_reported_to_sentry", async () => {
    m.uploadErr = new Error("boom");
    expect(await uploadCategoryImageAction(fd())).toEqual({ ok: false, error: "generic" });
    m.uploadErr = null;
    m.throwOnCreate = true;
    expect(await uploadCategoryImageAction(fd())).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalledTimes(2);
  });
});
