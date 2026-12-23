// @vitest-environment node
// F081: server akcija kontakt forme (veza FormData -> logika; IP iz zaglavlja; neočekivana greška).
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ submit: vi.fn(), capture: vi.fn(), admin: vi.fn(() => ({ tag: "admin" })), hdrs: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture }));
vi.mock("next/headers", () => ({ headers: m.hdrs }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: m.admin }));
vi.mock("@/lib/landing/contact", () => ({ submitContact: m.submit }));

import { submitContactAction } from "@/app/(marketing)/actions";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  Object.entries(o).forEach(([k, v]) => f.set(k, v));
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  m.hdrs.mockResolvedValue({ get: (n: string) => (n === "x-forwarded-for" ? "5.5.5.5, 6.6.6.6" : null) });
});

describe("kontakt forma: server akcija", () => {
  it("test_AS_013_action_passes_form_fields_and_client_ip_to_logic", async () => {
    m.submit.mockResolvedValue({ ok: true, data: { id: "1" } });
    const r = await submitContactAction(null, fd({ name: "Ana", venueName: "Bar Ana", contact: "a@b.co", message: "zdravo svima", website: "" }));
    expect(r).toEqual({ ok: true, data: { id: "1" } });
    expect(m.submit).toHaveBeenCalledWith({ tag: "admin" }, { name: "Ana", venueName: "Bar Ana", contact: "a@b.co", message: "zdravo svima", website: "" }, "5.5.5.5");
  });
  it("test_AS_014_action_returns_field_error_from_logic", async () => {
    m.submit.mockResolvedValue({ ok: false, error: "nameInvalid", field: "name" });
    expect(await submitContactAction(null, fd({}))).toEqual({ ok: false, error: "nameInvalid", field: "name", values: { name: "", venueName: "", contact: "", message: "" } });
  });
  it("test_AS_014_action_returns_typed_values_with_validation_error_so_form_keeps_them", async () => {
    m.submit.mockResolvedValue({ ok: false, error: "nameInvalid", field: "name" });
    const r = await submitContactAction(null, fd({ name: "", venueName: "Bar Ana", contact: "a@b.co", message: "zdravo svima" }));
    expect(r).toEqual({ ok: false, error: "nameInvalid", field: "name", values: { name: "", venueName: "Bar Ana", contact: "a@b.co", message: "zdravo svima" } });
  });
  it("test_AS_014_action_returns_typed_values_with_throttle_error", async () => {
    m.submit.mockResolvedValue({ ok: false, error: "tooManyAttempts" });
    const r = await submitContactAction(null, fd({ name: "Ana", venueName: "Bar", contact: "a@b.co", message: "zdravo svima" }));
    expect(r).toMatchObject({ ok: false, error: "tooManyAttempts", values: { name: "Ana", message: "zdravo svima" } });
  });
  it("test_AS_013_unexpected_exception_returns_generic_and_reports_to_sentry", async () => {
    m.submit.mockRejectedValue(new Error("boom"));
    expect(await submitContactAction(null, fd({ name: "Ana" }))).toEqual({ ok: false, error: "generic", values: { name: "Ana", venueName: "", contact: "", message: "" } });
    expect(m.capture).toHaveBeenCalledTimes(1);
  });
});
