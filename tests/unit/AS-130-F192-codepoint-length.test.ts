// @vitest-environment node
// F192 (AS-130): razlog odbijanja se broji u znakovima (code points) kao u bazi (char_length), ne u UTF-16 jedinicama.
import { describe, expect, it } from "vitest";
import { REJECT_REASON_MAX, clampReason, reasonLength, validateRejectReason } from "@/lib/orders/status";
import { rejectOrder } from "@/lib/staff/order-actions";

const ID = "11111111-1111-4111-8111-111111111111";

describe("F192 razlog: dužina u znakovima", () => {
  it("test_AS_130_emoji_counts_as_one_character", () => {
    expect(reasonLength("😀")).toBe(1);
    expect("😀".length).toBe(2);
  });
  it("test_AS_130_exactly_limit_emoji_reason_is_accepted_and_one_more_is_refused", () => {
    expect(validateRejectReason("😀".repeat(REJECT_REASON_MAX))).toMatchObject({ ok: true });
    expect(validateRejectReason("😀".repeat(REJECT_REASON_MAX + 1))).toEqual({ ok: false, error: "reason_too_long" });
  });
  it("test_AS_130_server_action_accepts_limit_emoji_reason_and_refuses_over_limit", async () => {
    const calls: unknown[] = [];
    const deps = { actor: async () => ({ id: "u" }), setStatus: async (...a: unknown[]) => { calls.push(a); return { data: { ok: true }, error: null }; } } as never;
    const ok = await rejectOrder(deps, { orderId: ID, reason: "😀".repeat(REJECT_REASON_MAX) });
    expect(ok.ok).toBe(true);
    const bad = await rejectOrder(deps, { orderId: ID, reason: "😀".repeat(REJECT_REASON_MAX + 1) });
    expect(bad).toEqual({ ok: false, error: "reason_too_long" });
    expect(calls).toHaveLength(1);
  });
  it("test_AS_130_client_clamp_cuts_by_characters_without_splitting_surrogates", () => {
    const clamped = clampReason("😀".repeat(REJECT_REASON_MAX + 5));
    expect(reasonLength(clamped)).toBe(REJECT_REASON_MAX);
    expect(clamped).toBe("😀".repeat(REJECT_REASON_MAX));
    expect(clampReason("kratko")).toBe("kratko");
  });
});
