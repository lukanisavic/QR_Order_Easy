// @vitest-environment node
// F155 (FU-15, AS-130): razlog odbijanja mora imati bar jedan vidljiv znak.
import { describe, expect, it } from "vitest";
import { hasVisibleChar, validateRejectReason } from "@/lib/orders/status";
import { rejectOrder, reasonError } from "@/lib/staff/order-actions";

const ID = "11111111-1111-4111-8111-111111111111";
const INVISIBLE = ["\u200e", "\u00ad", "\u2800", "\u3164", "\u200b", "\u200f", "\u2060", "\ufeff", "\u115f", "\t\n", "\u00a0"];

describe("F155 razlog bez vidljivog znaka", () => {
  it.each(INVISIBLE)("test_AS_130_reason_made_only_of_invisible_char_%j_is_rejected", (ch) => {
    expect(hasVisibleChar(ch.repeat(3))).toBe(false);
    expect(validateRejectReason(ch.repeat(3))).toEqual({ ok: false, error: "reason_required" });
    expect(reasonError(` ${ch} `)).toBe("reason_required");
  });
  it("test_AS_130_mix_of_invisible_chars_is_rejected_and_one_visible_char_is_enough", () => {
    expect(validateRejectReason("\u200e\u00ad\u2800\u3164")).toEqual({ ok: false, error: "reason_required" });
    expect(validateRejectReason("\u200e\u00ad.\u3164")).toMatchObject({ ok: true });
    expect(validateRejectReason("Nema ćevapa")).toEqual({ ok: true, reason: "Nema ćevapa" });
  });
  it("test_AS_130_server_action_refuses_invisible_reason_before_calling_the_database", async () => {
    const setStatus = async () => ({ data: { ok: true }, error: null });
    const calls: unknown[] = [];
    const deps = { setStatus: async (...a: unknown[]) => { calls.push(a); return setStatus(); } } as never;
    const r = await rejectOrder(deps, { orderId: ID, reason: "\u200e\u3164\u2800" });
    expect(r).toEqual({ ok: false, error: "reason_required" });
    expect(calls).toHaveLength(0);
  });
});
