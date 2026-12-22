// F177 (AS-150): Top 10 se grupiše po nazivu proizvoda (dnevna tabela nema ID proizvoda); ograničenje je dokumentovano
// u kodu (topProducts), a ovaj test ga fiksira kako promjena ponašanja ne bi prošla nezapaženo.
import { describe, expect, it } from "vitest";
import { topProducts } from "@/lib/stats/owner-stats";

const r = (productName: string, quantity: number, start = "2026-11-01") => ({ start, productName, quantity });

describe("Top 10 grupisanje po nazivu (poznato ograničenje)", () => {
  it("test_AS_150_same_name_is_merged_across_periods_and_summed", () => {
    expect(topProducts([r("Pivo", 3, "2026-10-01"), r("Pivo", 4, "2026-11-01")])).toEqual([{ productName: "Pivo", quantity: 7 }]);
  });
  it("test_AS_150_renamed_product_appears_as_two_rows_known_limitation_no_product_id_in_daily_stats", () => {
    const top = topProducts([r("Pivo 0.5", 5), r("Pivo 0,5l", 4)]);
    expect(top).toEqual([{ productName: "Pivo 0.5", quantity: 5 }, { productName: "Pivo 0,5l", quantity: 4 }]);
  });
  it("test_AS_150_zero_quantity_rows_are_excluded_and_only_ten_are_returned", () => {
    const rows = Array.from({ length: 12 }, (_, i) => r(`P${String(i).padStart(2, "0")}`, i + 1));
    rows.push(r("Nula", 0));
    const top = topProducts(rows);
    expect(top).toHaveLength(10);
    expect(top.map((t) => t.productName)).not.toContain("Nula");
    expect(top[0]).toEqual({ productName: "P11", quantity: 12 });
  });
});
