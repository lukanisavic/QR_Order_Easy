// F050: čista logika toka statusa (AS-131, AS-130).
import { describe, expect, it } from "vitest";
import { canTransition, nextStatuses, validateRejectReason, type OrderStatus } from "@/lib/orders/status";

const ALL: OrderStatus[] = ["pending", "accepted", "preparing", "ready", "served", "rejected"];

describe("F050 status logika", () => {
  it("test_AS_131_only_the_next_step_is_allowed", () => {
    const allowed = new Set(["pending>accepted", "pending>rejected", "accepted>preparing", "preparing>ready", "ready>served"]);
    for (const a of ALL) for (const b of ALL) expect(canTransition(a, b)).toBe(allowed.has(`${a}>${b}`));
  });

  it("test_AS_131_no_backwards_and_terminal_states_have_no_next", () => {
    expect(canTransition("preparing", "accepted")).toBe(false);
    expect(canTransition("served", "ready")).toBe(false);
    expect(nextStatuses("served")).toEqual([]);
    expect(nextStatuses("rejected")).toEqual([]);
    expect(nextStatuses("accepted")).toEqual(["preparing"]);
  });

  it("test_AS_130_reject_reason_is_required_and_trimmed", () => {
    expect(validateRejectReason("")).toEqual({ ok: false, error: "reason_required" });
    expect(validateRejectReason("   ")).toEqual({ ok: false, error: "reason_required" });
    expect(validateRejectReason(null)).toEqual({ ok: false, error: "reason_required" });
    expect(validateRejectReason("  Nema artikla ")).toEqual({ ok: true, reason: "Nema artikla" });
    expect(validateRejectReason("x".repeat(301))).toEqual({ ok: false, error: "reason_too_long" });
    expect(validateRejectReason("x".repeat(300)).ok).toBe(true);
  });
});
