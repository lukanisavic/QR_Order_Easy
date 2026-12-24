import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isStaffTabActive, STAFF_NAV } from "@/lib/staff/nav";
import en from "../../messages/en.json";
import sr from "../../messages/sr.json";

const nav = vi.hoisted(() => ({ path: "/osoblje" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));

import { StaffNav } from "@/components/staff/staff-nav";

afterEach(cleanup);
const ui = () => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <StaffNav />
  </NextIntlClientProvider>
);

describe("tabovi panela osoblja", () => {
  it("test_AS_140_tabs_are_active_tables_history_products_under_osoblje", () => {
    expect(STAFF_NAV.map((n) => n.href)).toEqual(["/osoblje", "/osoblje/stolovi", "/osoblje/istorija", "/osoblje/proizvodi"]);
  });
  it("test_AS_140_active_tab_only_on_exact_route_others_on_subroutes", () => {
    expect(isStaffTabActive("/osoblje", "/osoblje")).toBe(true);
    expect(isStaffTabActive("/osoblje", "/osoblje/stolovi")).toBe(false);
    expect(isStaffTabActive("/osoblje/stolovi", "/osoblje/stolovi/")).toBe(true);
    expect(isStaffTabActive("/osoblje/stolovi", "/osoblje/stolovi-x")).toBe(false);
  });
  it("test_AS_140_nav_renders_all_tabs_with_touch_size_and_account_link", () => {
    nav.path = "/osoblje/istorija";
    render(ui());
    for (const n of ["Aktivne", "Stolovi", "Istorija", "Proizvodi"]) {
      const a = screen.getByRole("link", { name: n });
      expect(a.className).toContain("min-h-11");
    }
    expect(screen.getByRole("link", { name: "Istorija" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Aktivne" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Moj nalog" })).toHaveAttribute("href", "/nalog");
  });
  it("test_AS_140_nav_wraps_instead_of_clipping_account_link_or_overflowing_page", () => {
    render(ui());
    const cls = screen.getByTestId("staff-nav").className;
    expect(cls).toContain("flex-wrap");
    expect(cls).not.toContain("overflow-x"); // F168: odsječeni „Moj nalog“ na 390 px
    expect(screen.getByRole("link", { name: "Moj nalog" }).className).toContain("shrink-0");
  });
  it("test_AS_140_every_staff_nav_key_translated_in_both_languages", () => {
    for (const m of [sr, en]) {
      for (const { key } of STAFF_NAV) expect((m.StaffNav as Record<string, string>)[key]).toBeTruthy();
      expect(m.StaffNav.account).toBeTruthy();
    }
  });
  it("test_AS_038_staff_nav_has_no_owner_page_links", () => {
    render(ui());
    for (const a of screen.getAllByRole("link")) expect(a.getAttribute("href")).not.toMatch(/^\/panel/);
  });
});
