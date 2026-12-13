import { describe, expect, it } from "vitest";
import { isNavActive, PANEL_NAV } from "@/lib/panel/nav";
import en from "../../messages/en.json";
import sr from "../../messages/sr.json";

describe("navigacija panela vlasnika", () => {
  it("test_AS_038_nav_lists_all_owner_pages_under_panel", () => {
    expect(PANEL_NAV.map((n) => n.href)).toEqual([
      "/panel", "/panel/porudzbine", "/panel/stolovi", "/panel/kategorije",
      "/panel/proizvodi", "/panel/zaposleni", "/panel/statistika", "/panel/podesavanja",
    ]);
  });
  it("test_AS_038_home_is_active_only_on_exact_route", () => {
    expect(isNavActive("/panel", "/panel")).toBe(true);
    expect(isNavActive("/panel", "/panel/stolovi")).toBe(false);
  });
  it("test_AS_038_subroutes_activate_their_item_not_siblings", () => {
    expect(isNavActive("/panel/stolovi", "/panel/stolovi/")).toBe(true);
    expect(isNavActive("/panel/stolovi", "/panel/stolovi/novi?x=1")).toBe(true);
    expect(isNavActive("/panel/stolovi", "/panel/stolovi-x")).toBe(false);
  });
  it("test_AS_038_every_nav_key_is_translated_in_both_languages", () => {
    for (const m of [sr, en]) {
      for (const { key } of PANEL_NAV) expect((m.PanelNav as Record<string, string>)[key]).toBeTruthy();
      expect(m.PanelNav.account).toBeTruthy();
    }
  });
});
