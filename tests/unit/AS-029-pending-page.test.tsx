import { cleanup, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const access = vi.hoisted(() => ({ value: { kind: "pending" } as { kind: string } }));
const redirectMock = vi.hoisted(() =>
  vi.fn((to: string) => {
    throw new Error(`REDIRECT:${to}`);
  }),
);
vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => (sr.Pending as unknown as Record<string, string>)[key],
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => access.value }));
vi.mock("@/app/(auth)/na-cekanju/actions", () => ({ logoutAction: vi.fn() }));

import NaCekanjuPage, { generateMetadata } from "@/app/(auth)/na-cekanju/page";

beforeEach(() => {
  cleanup();
  redirectMock.mockClear();
});

describe("F014 stranica /na-cekanju", () => {
  it("test_AS_029_pending_owner_sees_awaiting_approval_screen_with_logout", async () => {
    access.value = { kind: "pending" };
    render(await NaCekanjuPage());
    expect(screen.getByRole("heading")).toHaveTextContent("Vaš lokal čeka odobrenje");
    expect(screen.getByRole("button", { name: "Odjavi se" })).toBeInTheDocument();
    expect(await generateMetadata()).toEqual({ title: "Vaš lokal čeka odobrenje" });
  });
  it("test_AS_045_rejected_owner_sees_request_not_approved_message", async () => {
    access.value = { kind: "rejected" };
    render(await NaCekanjuPage());
    expect(screen.getByRole("heading")).toHaveTextContent("Zahtjev nije odobren");
    expect(screen.queryByText(/čeka odobrenje/)).toBeNull();
  });
  it("test_AS_029_disabled_owner_sees_deactivated_message", async () => {
    access.value = { kind: "disabled" };
    render(await NaCekanjuPage());
    expect(screen.getByRole("heading")).toHaveTextContent("Lokal je deaktiviran");
  });
  it("test_AS_029_anonymous_is_sent_to_login", async () => {
    access.value = { kind: "anonymous" };
    await expect(NaCekanjuPage()).rejects.toThrow("REDIRECT:/prijava");
  });
  it("test_AS_029_approved_owner_is_sent_to_panel_not_shown_pending_screen", async () => {
    access.value = { kind: "allowed" };
    await expect(NaCekanjuPage()).rejects.toThrow("REDIRECT:/panel");
  });
});
