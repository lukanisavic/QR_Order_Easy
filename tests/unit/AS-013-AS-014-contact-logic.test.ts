// @vitest-environment node
// F081: logika kontakt forme (zod + honeypot + ograničenje pokušaja + upis), bez žive baze.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ capture: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture }));

import { CONTACT_RULE, submitContact, validateContact } from "@/lib/landing/contact";

const store = { blocked: false, rpcFail: false, insertError: null as { code: string } | null, inserts: [] as unknown[], records: [] as unknown[] };
const admin = {
  rpc: async (fn: string, a: unknown) => {
    if (store.rpcFail) return { data: null, error: { message: "down" } };
    if (fn === "auth_throttle_hit") {
      // Atomski brojač: provjera i upis u jednom koraku (kao u bazi), limit po paru = CONTACT_RULE.maxPair
      const a2 = a as { p_key: string; p_ip: string; p_max_pair: number };
      const used = store.records.filter((r) => (r as { p_key: string; p_ip: string }).p_key === a2.p_key && (r as { p_ip: string }).p_ip === a2.p_ip).length;
      if (store.blocked || used >= a2.p_max_pair) return { data: true, error: null };
      store.records.push(a);
      return { data: false, error: null };
    }
    return { data: null, error: null };
  },
  from: (t: string) => ({
    insert: (row: unknown) => {
      expect(t).toBe("contact_messages");
      if (!store.insertError) store.inserts.push(row);
      return { select: () => ({ single: async () => (store.insertError ? { data: null, error: store.insertError } : { data: { id: "id-1" }, error: null }) }) };
    },
  }),
} as never;

const good = { name: "Marko Marković", venueName: "Kafić Test", contact: "marko@example.com", message: "Zanima me aplikacija za moj kafić." };

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(store, { blocked: false, rpcFail: false, insertError: null, inserts: [], records: [] });
});

describe("kontakt forma: slanje (AS-013)", () => {
  it("test_AS_013_filled_form_is_stored_and_returns_ok", async () => {
    const r = await submitContact(admin, good, "1.1.1.1");
    expect(r).toEqual({ ok: true, data: { id: "id-1" } });
    expect(store.inserts).toEqual([{ name: "Marko Marković", venue_name: "Kafić Test", email: "marko@example.com", phone: null, message: good.message }]);
  });
  it("test_AS_013_phone_instead_of_email_is_accepted", async () => {
    const r = await submitContact(admin, { ...good, contact: "+382 67 123 456" }, "1.1.1.1");
    expect(r.ok).toBe(true);
    expect(store.inserts).toEqual([{ name: "Marko Marković", venue_name: "Kafić Test", email: null, phone: "+382 67 123 456", message: good.message }]);
  });
  it("test_AS_013_email_is_lowercased_and_input_trimmed", () => {
    const v = validateContact({ name: "  Ana  ", venueName: "  Bar Ana ", contact: "  ANA@Example.COM ", message: "  zdravo svima  " });
    expect(v).toEqual({ ok: true, data: { name: "Ana", venue_name: "Bar Ana", email: "ana@example.com", phone: null, message: "zdravo svima" } });
  });
});

describe("kontakt forma: prazna/neispravna polja (AS-014)", () => {
  it.each([
    ["name", { ...good, name: "" }, "nameInvalid"],
    ["name", { ...good, name: "   " }, "nameInvalid"],
    ["venueName", { ...good, venueName: "" }, "venueNameInvalid"],
    ["venueName", { ...good, venueName: "   " }, "venueNameInvalid"],
    ["contact", { ...good, contact: "" }, "contactInvalid"],
    ["message", { ...good, message: "" }, "messageInvalid"],
    ["message", { ...good, message: "    " }, "messageInvalid"],
  ])("test_AS_014_empty_%s_is_rejected_with_field_error_and_nothing_stored", async (field, input, error) => {
    const r = await submitContact(admin, input, "1.1.1.1");
    expect(r).toEqual({ ok: false, error, field });
    expect(store.inserts).toHaveLength(0);
    expect(store.records).toHaveLength(0);
  });
  it("test_AS_014_missing_fields_in_form_data_are_treated_as_empty", async () => {
    const r = await submitContact(admin, {}, "1.1.1.1");
    expect(r).toEqual({ ok: false, error: "nameInvalid", field: "name" });
  });
  it("test_AS_014_first_problem_follows_field_order", () => {
    expect(validateContact({ name: "", venueName: "", contact: "", message: "" })).toMatchObject({ field: "name" });
    expect(validateContact({ name: "Ana", venueName: "", contact: "", message: "" })).toMatchObject({ field: "venueName" });
    expect(validateContact({ name: "Ana", venueName: "Bar", contact: "", message: "" })).toMatchObject({ field: "contact" });
    expect(validateContact({ name: "Ana", venueName: "Bar", contact: "a@b.co", message: "" })).toMatchObject({ field: "message" });
  });
  it.each(["abc", "a@", "@b.com", "12", "1234", "+++++++", "ana@@x.com", "12345678901234567890123456789012"])("test_AS_014_invalid_contact_%s_is_rejected", (contact) => {
    expect(validateContact({ ...good, contact })).toMatchObject({ ok: false, error: "contactInvalid", field: "contact" });
  });
  it("test_AS_014_length_limits_are_enforced", () => {
    expect(validateContact({ ...good, name: "A" })).toMatchObject({ field: "name" });
    expect(validateContact({ ...good, name: "A".repeat(101) })).toMatchObject({ field: "name" });
    expect(validateContact({ ...good, venueName: "A" })).toMatchObject({ field: "venueName" });
    expect(validateContact({ ...good, venueName: "A".repeat(101) })).toMatchObject({ field: "venueName" });
    expect(validateContact({ ...good, venueName: "A".repeat(100) }).ok).toBe(true);
    expect(validateContact({ ...good, message: "abcd" })).toMatchObject({ field: "message" });
    expect(validateContact({ ...good, message: "x".repeat(2001) })).toMatchObject({ field: "message" });
    expect(validateContact({ ...good, message: "x".repeat(2000) }).ok).toBe(true);
    expect(validateContact({ ...good, contact: `${"a".repeat(250)}@b.co` })).toMatchObject({ field: "contact" });
  });
});

describe("kontakt forma: zloupotreba i greške", () => {
  // F229: forma i baza (char_length) moraju isto brojati. Emoji je u JS-u dvije jedinice, a u bazi jedan znak;
  // zod 4.6 broji kao baza, pa ovo čuva to ponašanje (nadogradnja ili prelazak na .length ga ne smiju promijeniti).
  it.each([
    ["message", "messageInvalid", 5, 2000],
    ["name", "nameInvalid", 2, 100],
    ["venueName", "venueNameInvalid", 2, 100],
  ] as const)("test_AS_013_emoji_%s_length_is_counted_like_the_database", (field, error, min, max) => {
    const input = (n: number) => ({ name: "Ana", venueName: "Kafe", contact: "ana@example.invalid", message: "Dobar dan svima", [field]: "😀".repeat(n) });
    expect(validateContact(input(min - 1))).toEqual({ ok: false, error, field });
    expect(validateContact(input(min)).ok).toBe(true);
    expect(validateContact(input(max)).ok).toBe(true);
    expect(validateContact(input(max + 1))).toEqual({ ok: false, error, field });
  });
  it("test_AS_013_honeypot_filled_pretends_success_and_stores_nothing", async () => {
    const r = await submitContact(admin, { ...good, website: "http://spam.example" }, "1.1.1.1");
    expect(r).toEqual({ ok: true, data: { id: null } });
    expect(store.inserts).toHaveLength(0);
    expect(store.records).toHaveLength(0);
  });
  it("test_AS_013_throttled_sender_gets_tooManyAttempts_and_nothing_stored", async () => {
    store.blocked = true;
    const r = await submitContact(admin, good, "1.1.1.1");
    expect(r).toEqual({ ok: false, error: "tooManyAttempts" });
    expect(store.inserts).toHaveLength(0);
  });
  it("test_AS_013_every_accepted_attempt_is_recorded_under_contact_scope", async () => {
    await submitContact(admin, good, "9.9.9.9");
    expect(store.records).toEqual([expect.objectContaining({ p_scope: "contact", p_key: "marko@example.com", p_ip: "9.9.9.9" })]);
    expect(CONTACT_RULE.scope).toBe("contact");
  });
  it("test_AS_013_parallel_submits_over_the_limit_do_not_pass_and_only_limit_rows_are_stored", async () => {
    const rs = await Promise.all(Array.from({ length: 10 }, () => submitContact(admin, good, "2.2.2.2")));
    expect(rs.filter((r) => r.ok)).toHaveLength(CONTACT_RULE.maxPair);
    expect(rs.filter((r) => !r.ok && r.error === "tooManyAttempts")).toHaveLength(10 - CONTACT_RULE.maxPair);
    expect(store.inserts).toHaveLength(CONTACT_RULE.maxPair);
  });
  it("test_AS_032_contact_uses_single_atomic_hit_call_not_separate_check_and_record", async () => {
    const fns: string[] = [];
    const spy = { ...(admin as object), rpc: async (fn: string) => { fns.push(fn); return { data: false, error: null }; } } as never;
    await submitContact(spy, good, "3.3.3.3");
    expect(fns).toEqual(["auth_throttle_hit"]);
  });
  it("test_AS_013_throttle_store_down_fails_closed_without_storing", async () => {
    store.rpcFail = true;
    const r = await submitContact(admin, good, "1.1.1.1");
    expect(r).toEqual({ ok: false, error: "generic" });
    expect(store.inserts).toHaveLength(0);
    expect(m.capture).toHaveBeenCalledTimes(1);
  });
  it("test_AS_013_db_error_returns_generic_and_sentry_gets_no_personal_data", async () => {
    store.insertError = { code: "23514" };
    const r = await submitContact(admin, good, "1.1.1.1");
    expect(r).toEqual({ ok: false, error: "generic" });
    const sent = JSON.stringify(m.capture.mock.calls);
    expect(sent).not.toContain("marko@example.com");
    expect(sent).not.toContain("Zanima me");
  });
});
