// @vitest-environment node
// F082: kontakt poruka stiže na adresu platforme preko Resend-a (mock; nikad pravi email).
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ capture: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture }));

import { sendContactEmail } from "@/lib/email/contact";
import { submitContact } from "@/lib/landing/contact";

const msg = { name: "Ana Test", venue_name: "Bar Test", email: "ana@example.invalid", phone: null, message: "Zanima me QR narudžba" };
const ok = () => ({ emails: { send: vi.fn().mockResolvedValue({ data: { id: "x" }, error: null }) } });

beforeEach(() => {
  vi.clearAllMocks();
  process.env.CONTACT_TO_EMAIL = "platform@example.invalid";
  process.env.CONTACT_FROM_EMAIL = "from@example.invalid";
  process.env.RESEND_API_KEY = "re_fake";
});

describe("F082 kontakt email", () => {
  it("test_AS_015_message_is_sent_to_platform_address_with_content", async () => {
    const c = ok();
    expect(await sendContactEmail(msg, c)).toEqual({ ok: true });
    const p = c.emails.send.mock.calls[0][0];
    expect(p.to).toBe("platform@example.invalid");
    expect(p.from).toBe("from@example.invalid");
    expect(p.text).toContain("Zanima me QR narudžba");
    expect(p.text).toContain("Ana Test");
    expect(p.replyTo).toBe("ana@example.invalid");
  });
  it("test_AS_015_phone_only_sender_has_no_reply_to", async () => {
    const c = ok();
    await sendContactEmail({ ...msg, email: null, phone: "+382 67 123 456" }, c);
    const p = c.emails.send.mock.calls[0][0];
    expect(p.replyTo).toBeUndefined();
    expect(p.text).toContain("+382 67 123 456");
  });
  it("test_AS_015_resend_error_goes_to_sentry_without_personal_data", async () => {
    const c = { emails: { send: vi.fn().mockResolvedValue({ data: null, error: { name: "rate_limit_exceeded", message: "ana@example.invalid" } }) } };
    expect(await sendContactEmail(msg, c)).toEqual({ ok: false, reason: "send_failed" });
    const e = m.capture.mock.calls[0][0] as Error;
    expect(e.message).not.toContain("ana");
    expect(e.message).not.toContain("Zanima");
  });
  it("test_AS_015_network_exception_does_not_throw", async () => {
    const c = { emails: { send: vi.fn().mockRejectedValue(new Error("ECONNRESET ana@example.invalid")) } };
    expect(await sendContactEmail(msg, c)).toEqual({ ok: false, reason: "send_failed" });
    expect((m.capture.mock.calls[0][0] as Error).message).not.toContain("ana");
  });
  it("test_AS_015_missing_config_sends_nothing", async () => {
    delete process.env.CONTACT_TO_EMAIL;
    const c = ok();
    expect(await sendContactEmail(msg, c)).toEqual({ ok: false, reason: "not_configured" });
    expect(c.emails.send).not.toHaveBeenCalled();
  });
  it("test_AS_015_without_injected_client_nothing_is_sent_under_vitest", async () => {
    expect(await sendContactEmail(msg)).toEqual({ ok: false, reason: "not_configured" });
  });
});

function fakeAdmin(insertOk: boolean) {
  return {
    rpc: async (fn: string) => ({ data: fn === "auth_throttle_blocked" ? false : null, error: null }),
    from: () => ({ insert: () => ({ select: () => ({ single: async () => (insertOk ? { data: { id: "id1" }, error: null } : { data: null, error: { code: "X" } }) }) }) }),
  } as never;
}
const input = { name: "Ana Test", venueName: "Bar Test", contact: "ana@example.invalid", message: "dovoljno dugačka poruka" };

describe("F082 upis ne zavisi od emaila", () => {
  it("test_AS_015_stored_message_succeeds_even_if_notify_throws", async () => {
    const notify = vi.fn().mockRejectedValue(new Error("boom"));
    const r = await submitContact(fakeAdmin(true), input, "1.1.1.1", notify);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(r).toEqual({ ok: true, data: { id: "id1" } });
  });
  it("test_AS_015_failed_insert_does_not_send_email", async () => {
    const notify = vi.fn();
    const r = await submitContact(fakeAdmin(false), input, "1.1.1.1", notify);
    expect(r.ok).toBe(false);
    expect(notify).not.toHaveBeenCalled();
  });
  it("test_AS_015_honeypot_does_not_send_email", async () => {
    const notify = vi.fn();
    await submitContact(fakeAdmin(true), { ...input, website: "spam" }, "1.1.1.1", notify);
    expect(notify).not.toHaveBeenCalled();
  });
});
