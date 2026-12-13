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
vi.mock("@/lib/auth/logout", () => ({ logout: vi.fn() }));

import { generateMetadata } from "@/app/(auth)/na-cekanju/page";
import { NaCekanjuContent as NaCekanjuPage } from "@/app/(auth)/na-cekanju/content";

beforeEach(() => {
  cleanup();
  redirectMock.mockClear();
});

describe("F014 stranica /na-cekanju", () => {
  it("test_AS_029_pending_owner_sees_awaiting_approval_screen_with_logout", async () => {
    access.value = { kind: "pending", role: "owner" } as never;
    render(await NaCekanjuPage());
    expect(screen.getByRole("heading")).toHaveTextContent("Vaš lokal čeka odobrenje");
    expect(screen.getByRole("button", { name: "Odjavi se" })).toBeInTheDocument();
    expect(await generateMetadata()).toEqual({ title: "Vaš lokal čeka odobrenje" });
  });
  it("test_AS_045_rejected_owner_sees_request_not_approved_message", async () => {
    access.value = { kind: "rejected", role: "owner" } as never;
    render(await NaCekanjuPage());
    expect(screen.getByRole("heading")).toHaveTextContent("Zahtjev nije odobren");
    expect(screen.queryByText(/čeka odobrenje/)).toBeNull();
  });
  it("test_AS_029_disabled_owner_is_sent_to_deactivated_screen", async () => {
    access.value = { kind: "disabled" };
    await expect(NaCekanjuPage()).rejects.toThrow("REDIRECT:/iskljucen");
  });
  it("test_AS_029_anonymous_is_sent_to_login", async () => {
    access.value = { kind: "anonymous" };
    await expect(NaCekanjuPage()).rejects.toThrow("REDIRECT:/prijava");
  });
  it("test_AS_029_approved_owner_is_sent_to_panel_not_shown_pending_screen", async () => {
    access.value = { kind: "allowed", role: "owner" } as never;
    await expect(NaCekanjuPage()).rejects.toThrow("REDIRECT:/panel");
  });
  it("test_AS_029_approved_staff_is_sent_to_osoblje_not_panel", async () => {
    access.value = { kind: "allowed", role: "staff" } as never;
    await expect(NaCekanjuPage()).rejects.toThrow("REDIRECT:/osoblje");
  });
  it("test_AS_029_pending_staff_sees_contact_the_owner_text_not_owner_text", async () => {
    for (const kind of ["pending", "rejected"]) {
      cleanup();
      access.value = { kind, role: "staff" } as never;
      render(await NaCekanjuPage());
      expect(screen.getByRole("heading")).toHaveTextContent("Lokal još nije aktivan");
      expect(screen.getByText("Lokal još nije aktivan. Obratite se vlasniku.")).toBeInTheDocument();
      expect(screen.queryByText(/Primili smo vaš zahtjev/)).toBeNull();
    }
  });
  it("test_AS_029_staff_text_exists_in_serbian_and_english", async () => {
    const en = (await import("../../messages/en.json")).default as { Pending: Record<string, string> };
    expect(en.Pending.staffTitle).toBeTruthy();
    expect(en.Pending.staffBody).toMatch(/owner/i);
    expect((sr.Pending as unknown as Record<string, string>).staffBody).toMatch(/vlasnik/);
  });
});
