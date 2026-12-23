// F084: čista logika liste kontakt poruka: stranice i izmjene (pročitano / brisanje).
import { describe, expect, it, vi } from "vitest";
import { changeContactMessage, CONTACT_PAGE_SIZE, pageRange, parsePage, totalPages, type ContactMessageDeps } from "@/lib/admin/contact-messages";

const ID = "6f1b1a5e-1c1a-4c0e-9d1a-0b3f3c6a1e11";
const mk = (over: Partial<ContactMessageDeps> = {}) => {
  const deps: ContactMessageDeps = {
    isSuperadmin: vi.fn(async () => true),
    setRead: vi.fn(async () => ({ data: [{ id: ID }], error: null })),
    remove: vi.fn(async () => ({ data: [{ id: ID }], error: null })),
    now: () => new Date("2026-12-23T10:00:00Z"),
    ...over,
  };
  return deps;
};

describe("F084 stranice", () => {
  it("test_AS_055_page_param_is_parsed_defensively", () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage("3")).toBe(3);
    expect(parsePage(["4", "9"])).toBe(4);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("1.5")).toBe(1);
    expect(parsePage("")).toBe(1);
    expect(parsePage("abc")).toBe(1);
    expect(parsePage("-2")).toBe(1);
    expect(parsePage("99999999")).toBe(1);
  });

  it("test_AS_055_ranges_cover_every_row_without_a_1000_row_cap", () => {
    expect(pageRange(1)).toEqual({ from: 0, to: CONTACT_PAGE_SIZE - 1 });
    expect(pageRange(2).from).toBe(CONTACT_PAGE_SIZE);
    expect(totalPages(0)).toBe(1);
    expect(totalPages(CONTACT_PAGE_SIZE)).toBe(1);
    expect(totalPages(CONTACT_PAGE_SIZE + 1)).toBe(2);
    // 2500 poruka = 125 stranica, zadnja stranica počinje iza 1000. reda
    expect(totalPages(2500)).toBe(125);
    expect(pageRange(125).from).toBeGreaterThan(1000);
  });
});

describe("F084 izmjene poruke", () => {
  it("test_AS_055_mark_read_sets_timestamp_and_mark_unread_clears_it", async () => {
    const d = mk();
    expect(await changeContactMessage(d, { id: ID, action: "markRead" })).toEqual({ ok: true });
    expect(d.setRead).toHaveBeenCalledWith(ID, "2026-12-23T10:00:00.000Z");
    expect(await changeContactMessage(d, { id: ID, action: "markUnread" })).toEqual({ ok: true });
    expect(d.setRead).toHaveBeenLastCalledWith(ID, null);
    expect(d.remove).not.toHaveBeenCalled();
  });

  it("test_AS_055_delete_removes_only_that_message", async () => {
    const d = mk();
    expect(await changeContactMessage(d, { id: ID, action: "delete" })).toEqual({ ok: true });
    expect(d.remove).toHaveBeenCalledWith(ID);
    expect(d.setRead).not.toHaveBeenCalled();
  });

  it("test_AS_055_failure_invalid_input_never_reaches_the_database", async () => {
    const d = mk();
    for (const raw of [null, {}, { id: "x", action: "delete" }, { id: ID, action: "edit" }]) {
      expect(await changeContactMessage(d, raw)).toEqual({ ok: false, error: "invalidInput" });
    }
    expect(d.isSuperadmin).not.toHaveBeenCalled();
    expect(d.setRead).not.toHaveBeenCalled();
    expect(d.remove).not.toHaveBeenCalled();
  });

  it("test_AS_055_failure_non_superadmin_is_forbidden_without_any_change", async () => {
    const d = mk({ isSuperadmin: vi.fn(async () => false) });
    expect(await changeContactMessage(d, { id: ID, action: "delete" })).toEqual({ ok: false, error: "forbidden" });
    expect(await changeContactMessage(d, { id: ID, action: "markRead" })).toEqual({ ok: false, error: "forbidden" });
    expect(d.setRead).not.toHaveBeenCalled();
    expect(d.remove).not.toHaveBeenCalled();
  });

  it("test_AS_055_failure_database_error_and_missing_row_are_reported", async () => {
    const err = mk({ remove: vi.fn(async () => ({ data: null, error: { message: "net" } })) });
    expect(await changeContactMessage(err, { id: ID, action: "delete" })).toEqual({ ok: false, error: "generic" });
    const none = mk({ setRead: vi.fn(async () => ({ data: [], error: null })) });
    expect(await changeContactMessage(none, { id: ID, action: "markRead" })).toEqual({ ok: false, error: "notFound" });
  });
});
