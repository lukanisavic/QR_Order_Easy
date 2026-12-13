import { describe, expect, it } from "vitest";
import { formatPrice, parsePriceInput } from "@/lib/format/price";

describe("formatPrice", () => {
  it("test_AS_076_formats_euro_with_comma_and_two_decimals", () => {
    expect(formatPrice(3.5)).toBe("3,50 €");
    expect(formatPrice(3)).toBe("3,00 €");
    expect(formatPrice("12.05")).toBe("12,05 €");
    expect(formatPrice(0.5)).toBe("0,50 €");
    expect(formatPrice(1234.5)).toBe("1.234,50 €");
  });
  it("test_AS_076_failure_non_finite_gives_empty_string", () => {
    expect(formatPrice(Number.NaN)).toBe("");
    expect(formatPrice("abc")).toBe("");
  });
});

describe("parsePriceInput", () => {
  it("test_AS_071_accepts_positive_with_up_to_two_decimals_comma_or_dot", () => {
    expect(parsePriceInput("3,50")).toBe(3.5);
    expect(parsePriceInput("3.5")).toBe(3.5);
    expect(parsePriceInput(" 12 ")).toBe(12);
    expect(parsePriceInput(0.01)).toBe(0.01);
  });
  it("test_AS_071_failure_rejects_zero_negative_three_decimals_text_and_empty", () => {
    for (const bad of ["0", "0,00", "-1", "3,505", "3.", ",5", "abc", "", "  ", "1e3", "3,5,0", "3 €", "100000", NaN, Infinity, -2, 3.505, null, undefined, {}]) {
      expect(parsePriceInput(bad), String(bad)).toBeNull();
    }
  });
});
