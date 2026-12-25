// @vitest-environment node
// F208: poslata kontakt poruka stvarno ide kroz podrazumijevanog pošiljaoca. Resend je lažan, a mreža zatvorena:
// nijedan pravi email ne može otići.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ send: vi.fn(), keys: [] as string[] }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: m.send };
    constructor(key: string) {
      m.keys.push(key);
    }
  },
}));

import { submitContact } from "@/lib/landing/contact";

beforeEach(() => {
  m.send.mockReset().mockResolvedValue({ data: { id: "x" }, error: null });
  m.keys.length = 0;
  vi.stubEnv("VITEST", "");
  vi.stubEnv("RESEND_API_KEY", "re_fake");
  vi.stubEnv("CONTACT_TO_EMAIL", "platform@example.invalid");
  vi.stubEnv("CONTACT_FROM_EMAIL", "from@example.invalid");
  vi.stubGlobal("fetch", vi.fn(async () => {
    throw new Error("network is closed in this test");
  }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("AS-013 kontakt forma: podrazumijevani pošiljalac", () => {
  it("test_AS_013_submitted_message_is_emailed_by_the_default_sender", async () => {
    const admin = {
      rpc: async () => ({ data: false, error: null }),
      from: () => ({ insert: () => ({ select: () => ({ single: async () => ({ data: { id: "1" }, error: null }) }) }) }),
    };
    const r = await submitContact(admin as never, { name: "Ana", venueName: "Bar Ana", contact: "ana@example.invalid", message: "Zanima me ponuda" }, "203.0.113.5");
    expect(r).toEqual({ ok: true, data: { id: "1" } });
    expect(m.keys).toEqual(["re_fake"]);
    expect(m.send).toHaveBeenCalledTimes(1);
    expect(m.send.mock.calls[0][0]).toMatchObject({ to: "platform@example.invalid", from: "from@example.invalid", replyTo: "ana@example.invalid" });
    expect(m.send.mock.calls[0][0].text).toContain("Zanima me ponuda");
  });
});
