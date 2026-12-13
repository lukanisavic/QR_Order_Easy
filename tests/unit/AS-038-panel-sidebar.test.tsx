import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const nav = vi.hoisted(() => ({ path: "/panel/stolovi" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));

import { PanelSidebar } from "@/components/panel/sidebar";

const ui = () => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <PanelSidebar />
  </NextIntlClientProvider>
);
afterEach(cleanup);

describe("bočni meni panela", () => {
  it("test_AS_038_sidebar_shows_all_links_and_account_link", () => {
    render(ui());
    for (const n of ["Početna", "Porudžbine", "Stolovi i QR", "Kategorije", "Proizvodi", "Zaposleni", "Statistika", "Podešavanja"])
      expect(screen.getByRole("link", { name: n, hidden: true })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Moj nalog", hidden: true })).toHaveAttribute("href", "/nalog");
  });
  it("test_AS_038_current_page_is_marked", () => {
    render(ui());
    expect(screen.getByRole("link", { name: "Stolovi i QR", hidden: true })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Početna", hidden: true })).not.toHaveAttribute("aria-current");
  });
  it("test_AS_038_mobile_menu_is_collapsed_and_toggles", () => {
    render(ui());
    const btn = screen.getByRole("button", { name: "Meni" });
    expect(btn).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByTestId("panel-nav")).toHaveAttribute("data-open", "false");
    fireEvent.click(btn);
    expect(screen.getByRole("button", { name: "Zatvori" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("panel-nav")).toHaveAttribute("data-open", "true");
  });
});
