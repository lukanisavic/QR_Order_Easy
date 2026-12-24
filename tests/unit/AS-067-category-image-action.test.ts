import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "22222222-2222-4222-8222-222222222222" } as Record<string, unknown>,
  revalidate: vi.fn(),
  sentry: vi.fn(),
  uploads: [] as string[],
  updates: [] as { eq: [string, unknown][] }[],
  throwOnCreate: false,
  bytes: null as Uint8Array | null,
  removed: [] as string[][],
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

import { confirmCategoryImageAction } from "@/app/panel/kategorije/image-action";

const V = "22222222-2222-4222-8222-222222222222";
const ID = "11111111-1111-4111-8111-111111111111";
const U = "33333333-3333-4333-8333-333333333333";
const PATH = `${V}/categories/${ID}-${U}.webp`;
const WEBP = Uint8Array.from([...Buffer.from("RIFF"), 1, 0, 0, 0, ...Buffer.from("WEBP")]);
beforeEach(() => {
  vi.clearAllMocks();
  m.updates = [];
  m.removed = [];
  m.throwOnCreate = false;
  m.bytes = WEBP;
  m.access = { kind: "allowed", role: "owner", venueId: V };
});

describe("AS-067 akcija potvrde slike kategorije (upload ide direktno u Storage)", () => {
  it("test_AS_067_owner_confirms_own_venue_path_and_update_scoped_by_venue", async () => {
    const r = await confirmCategoryImageAction({ categoryId: ID, path: PATH });
    expect(r.ok).toBe(true);
    expect(m.updates[0].eq).toContainEqual(["venue_id", V]);
    expect(m.revalidate).toHaveBeenCalledWith("/panel/kategorije");
  });
  it("test_AS_067_non_owner_forbidden_nothing_written", async () => {
    for (const a of [{ kind: "allowed", role: "staff", venueId: V }, { kind: "anonymous" }]) {
      m.access = a;
      expect(await confirmCategoryImageAction({ categoryId: ID, path: PATH })).toEqual({ ok: false, error: "forbidden" });
    }
    expect(m.updates).toEqual([]);
  });
  it("test_AS_067_path_in_other_venue_folder_is_forbidden", async () => {
    expect(await confirmCategoryImageAction({ categoryId: ID, path: `${U}/categories/${ID}-${U}.webp` })).toEqual({ ok: false, error: "forbidden" });
    expect(m.updates).toEqual([]);
  });
  it("test_AS_069_non_image_object_rejected_removed_and_nothing_saved", async () => {
    m.bytes = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0, 0]);
    expect(await confirmCategoryImageAction({ categoryId: ID, path: PATH })).toEqual({ ok: false, error: "imageBadType" });
    expect(m.removed.flat()).toContain(PATH);
    expect(m.updates).toEqual([]);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_069_missing_object_and_malformed_input_rejected", async () => {
    m.bytes = null;
    expect(await confirmCategoryImageAction({ categoryId: ID, path: PATH })).toEqual({ ok: false, error: "imageRequired" });
    expect(await confirmCategoryImageAction(undefined as never)).toEqual({ ok: false, error: "invalidInput" });
  });
  it("test_AS_069_network_failure_reported_to_sentry", async () => {
    m.throwOnCreate = true;
    expect(await confirmCategoryImageAction({ categoryId: ID, path: PATH })).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalledTimes(1);
  });
});
