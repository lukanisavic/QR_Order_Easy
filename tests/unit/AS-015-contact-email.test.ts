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

describe("F181 signal greške, timeout, env provjera", () => {
  it("test_AS_015_not_configured_is_reported_to_sentry_with_tag_and_no_personal_data", async () => {
    const cap = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ captureException: m.capture, captureMessage: cap }));
    vi.resetModules();
    const { submitContact: sc } = await import("@/lib/landing/contact");
    const notify = vi.fn().mockResolvedValue({ ok: false, reason: "not_configured" });
    const r = await sc(fakeAdmin(true), input, "1.1.1.1", notify);
    expect(r).toEqual({ ok: true, data: { id: "id1" } });
    expect(cap).toHaveBeenCalledTimes(1);
    const [msg1, opts] = cap.mock.calls[0];
    expect(opts.tags.reason).toBe("not_configured");
    expect(JSON.stringify([msg1, opts])).not.toContain("ana");
    vi.doUnmock("@sentry/nextjs");
  });
  it("test_AS_015_send_failed_is_reported_and_success_notify_is_not", async () => {
    const cap = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ captureException: m.capture, captureMessage: cap }));
    vi.resetModules();
    const { submitContact: sc } = await import("@/lib/landing/contact");
    await sc(fakeAdmin(true), input, "1.1.1.1", vi.fn().mockResolvedValue({ ok: true }));
    expect(cap).not.toHaveBeenCalled();
    await sc(fakeAdmin(true), input, "1.1.1.1", vi.fn().mockResolvedValue({ ok: false, reason: "send_failed" }));
    expect(cap.mock.calls[0][1].tags.reason).toBe("send_failed");
    vi.doUnmock("@sentry/nextjs");
  });
  it("test_AS_015_hanging_resend_times_out_as_its_own_reason_and_is_reported_to_sentry", async () => {
    vi.useFakeTimers();
    try {
      const c = { emails: { send: vi.fn().mockReturnValue(new Promise(() => {})) } };
      const p = sendContactEmail(msg, c);
      let settled = false;
      void p.then(() => { settled = true; });
      await vi.advanceTimersByTimeAsync(4999);
      expect(settled).toBe(false); // još čeka na 4999 ms
      await vi.advanceTimersByTimeAsync(2);
      expect(await p).toEqual({ ok: false, reason: "timeout" });
      expect(m.capture).toHaveBeenCalledTimes(1);
      expect((m.capture.mock.calls[0][0] as Error).message).toBe("contact email failed: timeout");
    } finally {
      vi.useRealTimers();
    }
  });
  it("test_AS_015_skipped_test_data_notify_result_sends_no_sentry_message", async () => {
    const cap = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ captureException: m.capture, captureMessage: cap }));
    vi.resetModules();
    const { submitContact: sc } = await import("@/lib/landing/contact");
    const r = await sc(fakeAdmin(true), input, "1.1.1.1", vi.fn().mockResolvedValue({ ok: false, reason: "skipped_test_data" }));
    expect(r).toEqual({ ok: true, data: { id: "id1" } });
    expect(cap).not.toHaveBeenCalled();
    await sc(fakeAdmin(true), input, "1.1.1.1", vi.fn().mockResolvedValue({ ok: false, reason: "timeout" }));
    expect(cap.mock.calls[0][1].tags.reason).toBe("timeout"); // pravi kvar se i dalje prijavljuje
    vi.doUnmock("@sentry/nextjs");
  });
  it("test_AS_015_env_check_lists_only_names_of_missing_vars", async () => {
    const { missingContactEnv } = await import("@/lib/email/env-check");
    expect(missingContactEnv({ CONTACT_TO_EMAIL: "x", RESEND_API_KEY: "k" })).toEqual(["CONTACT_FROM_EMAIL"]);
    expect(missingContactEnv({ CONTACT_TO_EMAIL: "x", CONTACT_FROM_EMAIL: "y", RESEND_API_KEY: "k" })).toEqual([]);
  });
  it("test_AS_015_env_check_warns_only_in_production", async () => {
    // Sentry se mocka eksplicitno, pa test ne zavisi od redoslijeda (prethodni testovi resetuju module i mockove).
    const cap = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ captureException: m.capture, captureMessage: cap }));
    vi.resetModules();
    const { warnIfContactEmailMisconfigured } = await import("@/lib/email/env-check");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    warnIfContactEmailMisconfigured({ NODE_ENV: "development" });
    expect(warn).not.toHaveBeenCalled();
    warnIfContactEmailMisconfigured({ NODE_ENV: "production" });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("RESEND_API_KEY");
    expect(cap).toHaveBeenCalledTimes(1);
    expect(cap.mock.calls[0][0]).toBe("contact email env missing in production");
    expect(cap.mock.calls[0][1].tags.area).toBe("contact_email");
    warn.mockRestore();
    vi.doUnmock("@sentry/nextjs");
  });
  it("test_AS_015_test_data_sender_is_never_emailed_even_with_real_config_and_no_sentry", async () => {
    const c = ok();
    const r = await sendContactEmail({ ...msg, name: "Test F184", email: "test-f184-abc123xyz@example.invalid" }, c);
    expect(r).toEqual({ ok: false, reason: "skipped_test_data" });
    expect(c.emails.send).not.toHaveBeenCalled();
    expect(m.capture).not.toHaveBeenCalled();
  });
  it("test_AS_015_phone_only_test_name_sender_is_not_emailed", async () => {
    const c = ok();
    const r = await sendContactEmail({ ...msg, name: "test-f081 qwerty", email: null, phone: "+382 67 123 456" }, c);
    expect(r).toEqual({ ok: false, reason: "skipped_test_data" });
    expect(c.emails.send).not.toHaveBeenCalled();
  });
  it("test_AS_015_real_looking_sender_is_still_emailed", async () => {
    const c = ok();
    expect(await sendContactEmail({ ...msg, email: "pravi@kafic.me" }, c)).toEqual({ ok: true });
    expect(c.emails.send).toHaveBeenCalledTimes(1);
  });
});
