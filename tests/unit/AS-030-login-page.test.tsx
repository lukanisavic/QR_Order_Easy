import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => (sr.Login as unknown as Record<string, string>)[key],
}));
vi.mock("@/app/(auth)/prijava/login-form", () => ({
  LoginForm: ({ next }: { next?: string }) => <form data-testid="form" data-next={next ?? ""} />,
}));

import { generateMetadata } from "@/app/(auth)/prijava/page";
import { PrijavaContent as PrijavaPage } from "@/app/(auth)/prijava/content";

describe("prijava: stranica", () => {
  afterEach(cleanup);
  it("test_AS_030_page_renders_title_and_passes_safe_next", async () => {
    render(await PrijavaPage({ searchParams: Promise.resolve({ next: "/panel/menu" }) }));
    expect(screen.getByText("Prijava")).toBeInTheDocument();
    expect(screen.getByTestId("form").dataset.next).toBe("/panel/menu");
    expect(await generateMetadata()).toEqual({ title: "Prijava" });
  });
  it("test_AS_030_page_links_to_registracija_and_shows_notice_only_after_failed_auto_sign_in", async () => {
    const a = render(await PrijavaPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("link", { name: sr.Login.registerLink })).toHaveAttribute("href", "/registracija");
    expect(screen.queryByRole("status")).toBeNull();
    a.unmount();
    render(await PrijavaPage({ searchParams: Promise.resolve({ registered: "1" }) }));
    expect(screen.getByRole("status")).toHaveTextContent(sr.Login.registeredNotice);
  });
  it("test_AS_030_page_drops_unsafe_next_and_handles_array_or_missing", async () => {
    const { unmount } = render(await PrijavaPage({ searchParams: Promise.resolve({ next: "//evil.com" }) }));
    expect(screen.getByTestId("form").dataset.next).toBe("/panel");
    unmount();
    const u2 = render(await PrijavaPage({ searchParams: Promise.resolve({ next: ["/a", "/b"] }) }));
    expect(screen.getByTestId("form").dataset.next).toBe("/a");
    u2.unmount();
    render(await PrijavaPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByTestId("form").dataset.next).toBe("");
  });
});
