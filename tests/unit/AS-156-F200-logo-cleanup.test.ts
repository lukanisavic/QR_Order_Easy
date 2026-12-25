// F200 (M9 scrutiny FU-7): čišćenje logoa nikad ne briše objekat koji baza u tom trenutku referencira.
import { describe, expect, it, vi } from "vitest";
import { confirmVenueLogo, removeVenueLogo, type LogoDeps } from "@/lib/venue/settings";

const V = "11111111-1111-4111-8111-111111111111";
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const logo = (c: string) => `${V}/logo/${c.repeat(8)}-${c.repeat(4)}-4${c.repeat(3)}-8${c.repeat(3)}-${c.repeat(12)}.png`;
const [OLD, MINE, THEIRS] = [logo("a"), logo("b"), logo("c")];
const OLD_DATE = "2020-01-01T00:00:00Z";

/** Lažni red lokala: `row` je vrijednost logo_url; `afterWrite` simulira drugu potvrdu koja upiše poslije nas. */
function fake(initial: string | null, objects: string[], over: Partial<LogoDeps> = {}) {
  const db = { row: initial };
  const removed: string[] = [];
  const reported = vi.fn();
  const d: LogoDeps = {
    actor: async () => ({ venueId: V }),
    download: async () => PNG,
    publicUrl: (p) => p,
    currentUrl: async () => db.row,
    setLogoUrl: async (_v, url) => {
      db.row = url;
      return { data: [{ id: V }], error: null };
    },
    removeObject: async (p) => void removed.push(p),
    pathFromUrl: (u) => u,
    listLogoObjects: async () => objects.map((path) => ({ path, createdAt: OLD_DATE })),
    reportError: reported,
    ...over,
  };
  return { d, db, removed, reported };
}

describe("F200 čišćenje logoa uz preklopljene potvrde", () => {
  it("test_AS_156_logo_saved_by_an_overlapping_confirm_is_not_swept", async () => {
    const f = fake(OLD, [OLD, MINE, THEIRS], {});
    f.d.listLogoObjects = async () => {
      f.db.row = THEIRS; // druga potvrda upiše poslije naše
      return [OLD, MINE, THEIRS].map((path) => ({ path, createdAt: OLD_DATE }));
    };
    expect((await confirmVenueLogo(f.d, MINE)).ok).toBe(true);
    expect(f.removed).not.toContain(THEIRS);
    expect(f.removed).toContain(OLD);
  });

  it("test_AS_156_failed_reread_deletes_nothing_keeps_ok_and_reports", async () => {
    let reads = 0;
    const boom = new Error("read");
    const f = fake(OLD, [OLD, THEIRS], {
      currentUrl: async () => {
        if (++reads === 1) return OLD;
        throw boom;
      },
    });
    expect((await confirmVenueLogo(f.d, MINE)).ok).toBe(true);
    expect(f.removed).toEqual([]);
    expect(f.reported).toHaveBeenCalledWith(boom);
  });

  it("test_AS_156_write_that_committed_but_lost_its_answer_keeps_the_new_logo", async () => {
    const f = fake(OLD, []);
    f.d.setLogoUrl = async (_v, url) => {
      f.db.row = url;
      return { data: null, error: new Error("timeout") };
    };
    expect(await confirmVenueLogo(f.d, MINE)).toEqual({ ok: false, error: "generic" });
    expect(f.removed).toEqual([]);
  });

  it("test_AS_156_remove_does_not_delete_an_object_that_is_referenced_again", async () => {
    const f = fake(OLD, []);
    f.d.setLogoUrl = async () => ({ data: [{ id: V }], error: null }); // red i dalje pokazuje na OLD
    expect((await removeVenueLogo(f.d)).ok).toBe(true);
    expect(f.removed).toEqual([]);
  });

  it("test_AS_156_list_error_is_reported_and_the_saved_logo_stays_ok", async () => {
    const boom = new Error("list");
    const f = fake(null, [], {
      listLogoObjects: async () => {
        throw boom;
      },
    });
    expect((await confirmVenueLogo(f.d, MINE)).ok).toBe(true);
    expect(f.reported).toHaveBeenCalledWith(boom);
  });
});
