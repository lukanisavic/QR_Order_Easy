// @vitest-environment node
import { describe, expect, it } from "vitest";
import { MAX_FAILURES, WINDOW_MS, clearFailures, isThrottled, recordFailure } from "@/lib/auth/login-throttle";

describe("ograničenje pokušaja prijave", () => {
  it("test_AS_032_throttles_after_max_failures_per_identifier_case_insensitive_and_expires", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < MAX_FAILURES - 1; i++) recordFailure("Pera", t0);
    expect(isThrottled("pera", t0)).toBe(false);
    recordFailure(" PERA ", t0);
    expect(isThrottled("pera", t0)).toBe(true);
    expect(isThrottled("neko.drugi", t0)).toBe(false);
    expect(isThrottled("pera", t0 + WINDOW_MS + 1)).toBe(false);
  });
  it("test_AS_032_clear_resets_counter", () => {
    for (let i = 0; i < MAX_FAILURES; i++) recordFailure("mika");
    expect(isThrottled("mika")).toBe(true);
    clearFailures("mika");
    expect(isThrottled("mika")).toBe(false);
  });
});
