// F200: trigger za aktivne porudžbine ima svoj SQLSTATE; opšti P0001 druge funkcije više ne znači „sto ima porudžbine“.
import { describe, expect, it } from "vitest";
import { ACTIVE_ORDERS_SQLSTATE, isActiveOrdersTriggerError } from "@/lib/tables/tables";

describe("F200 prepoznavanje greške brisanja stola", () => {
  it("test_AS_182_dedicated_sqlstate_and_the_old_trigger_error_are_both_recognised", () => {
    expect(isActiveOrdersTriggerError({ code: ACTIVE_ORDERS_SQLSTATE, message: "bilo šta" })).toBe(true);
    expect(isActiveOrdersTriggerError({ code: "P0001", message: "Sto ima aktivne porudžbine" })).toBe(true);
  });
  it("test_AS_182_unrelated_raise_or_other_errors_are_not_reported_as_active_orders", () => {
    for (const e of [{ code: "P0001", message: "nešto drugo" }, { code: "23503" }, null, "P0001"]) {
      expect(isActiveOrdersTriggerError(e)).toBe(false);
    }
  });
});
