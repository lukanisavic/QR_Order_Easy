import { describe, expect, it } from "vitest";
import { podgoricaDate } from "@/lib/admin/trial-expiring";
import { BEST_SELLER_PERIODS, bestSellerRange, parseBestSellerPeriod } from "@/lib/stats/owner-stats";

describe("AS-186 izbor perioda za najprodavanije", () => {
  it("AS-186 nudi tačno četiri perioda: danas, 7 dana, ovaj mjesec, prošli mjesec", () => {
    expect([...BEST_SELLER_PERIODS]).toEqual(["today", "7d", "month", "prev_month"]);
  });

  it("AS-186 neispravan ili nepoznat period pada na 7 dana", () => {
    expect(parseBestSellerPeriod(undefined)).toBe("7d");
    expect(parseBestSellerPeriod("year")).toBe("7d");
    expect(parseBestSellerPeriod("; drop")).toBe("7d");
    expect(parseBestSellerPeriod("prev_month")).toBe("prev_month");
  });

  it("AS-186 opsezi: danas, posljednjih 7 dana (uključujući danas)", () => {
    expect(bestSellerRange("today", "2026-12-22")).toEqual({ from: "2026-12-22", to: "2026-12-22" });
    expect(bestSellerRange("7d", "2026-12-22")).toEqual({ from: "2026-12-16", to: "2026-12-22" });
  });

  it("AS-186 opsezi: ovaj mjesec i prošli mjesec, prelaz godine", () => {
    expect(bestSellerRange("month", "2026-12-22")).toEqual({ from: "2026-12-01", to: "2026-12-22" });
    expect(bestSellerRange("prev_month", "2026-12-22")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(bestSellerRange("prev_month", "2027-01-05")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(bestSellerRange("7d", "2027-01-03")).toEqual({ from: "2026-12-28", to: "2027-01-03" });
  });

  it("AS-186 prošli mjesec poštuje februar i prijestupnu godinu", () => {
    expect(bestSellerRange("prev_month", "2027-03-10")).toEqual({ from: "2027-02-01", to: "2027-02-28" });
    expect(bestSellerRange("prev_month", "2028-03-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });

  it("AS-186 granice mjeseca prate Europe/Podgorica (ponoć i promjena sata)", () => {
    // 2026-12-31 23:30 UTC je već 1. januar u Podgorici (zima, UTC+1)
    const today = podgoricaDate(new Date("2026-12-31T23:30:00Z"));
    expect(today).toBe("2027-01-01");
    expect(bestSellerRange("month", today)).toEqual({ from: "2027-01-01", to: "2027-01-01" });
    expect(bestSellerRange("prev_month", today)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    // ljeto (UTC+2): 2026-04-30 22:30 UTC je 1. maj
    const may = podgoricaDate(new Date("2026-04-30T22:30:00Z"));
    expect(may).toBe("2026-05-01");
    expect(bestSellerRange("prev_month", may)).toEqual({ from: "2026-04-01", to: "2026-04-30" });
    // dan promjene na ljetno vrijeme (29.3.2026)
    expect(bestSellerRange("7d", podgoricaDate(new Date("2026-03-29T12:00:00Z")))).toEqual({ from: "2026-03-23", to: "2026-03-29" });
  });
});
