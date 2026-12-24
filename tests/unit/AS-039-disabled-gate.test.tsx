import { cleanup, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { getSiteConfig, viberLink, whatsappLink } from "@/config/site";
import { guardRedirect, homeFor } from "@/lib/auth/roles";
import { resolveVenueAccess } from "@/lib/auth/venue-access";

const access = vi.hoisted(() => ({ value: { kind: "disabled" } as { kind: string } }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => (sr.Disabled as unknown as Record<string, string>)[key],
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => access.value }));
vi.mock("@/lib/auth/logout", () => ({ logout: vi.fn() }));

import { IskljucenContent as IskljucenPage } from "@/app/iskljucen/content";

const owner = { role: "owner", venue_id: "v" } as const;
const staff = { role: "staff", venue_id: "v" } as const;

beforeEach(() => {
  cleanup();
  vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "info@example.test");
  vi.stubEnv("NEXT_PUBLIC_CONTACT_PHONE", "+381 64 123 4567");
  vi.stubEnv("NEXT_PUBLIC_INSTAGRAM_URL", "https://instagram.com/example");
});

describe("F017 blokada isključenog lokala", () => {
  it("test_AS_039_disabled_owner_sees_switched_off_message_with_contact_and_logout", async () => {
    access.value = { kind: "disabled" };
    render(await IskljucenPage());
    expect(screen.getByRole("heading")).toHaveTextContent("Lokal je isključen — kontaktirajte nas");
    expect(screen.getByRole("link", { name: "info@example.test" })).toHaveAttribute("href", "mailto:info@example.test");
    expect(screen.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", "https://wa.me/381641234567");
    expect(screen.getByRole("link", { name: "Viber" })).toHaveAttribute("href", "viber://chat?number=%2B381641234567");
    expect(screen.getByRole("link", { name: "Instagram" })).toHaveAttribute("href", "https://instagram.com/example");
    expect(screen.getByRole("button", { name: "Odjavi se" })).toBeInTheDocument();
  });
  it("test_AS_039_missing_env_hides_contacts_and_never_invents_values", async () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "");
    vi.stubEnv("NEXT_PUBLIC_CONTACT_PHONE", "");
    vi.stubEnv("NEXT_PUBLIC_INSTAGRAM_URL", "");
    access.value = { kind: "disabled" };
    const { container } = render(await IskljucenPage());
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(container.innerHTML).not.toContain("mailto:");
    const c = getSiteConfig();
    expect([c.contactEmail, c.contactPhone, c.instagramUrl, c.whatsappUrl, c.viberUrl]).toEqual(["", "", "", "", ""]);
    expect(screen.getByRole("button", { name: "Odjavi se" })).toBeInTheDocument();
  });
  it("test_AS_039_whatsapp_and_viber_links_derive_from_digits_only", () => {
    expect(whatsappLink("+381 (64) 123-4567")).toBe("https://wa.me/381641234567");
    expect(viberLink("+38164123456")).toBe("viber://chat?number=%2B38164123456");
    expect(whatsappLink("+38164")).toBe(""); // manje od 8 cifara se ne objavljuje
    expect(whatsappLink("")).toBe("");
  });
  it("test_AS_039_owner_and_staff_of_disabled_venue_cannot_use_any_panel_area", () => {
    for (const p of [owner, staff]) {
      const a = resolveVenueAccess(p, "disabled");
            expect(homeFor(a)).toBe("/iskljucen");
      expect(guardRedirect(a, "panel")).toBe("/iskljucen");
      expect(guardRedirect(a, "osoblje")).toBe("/iskljucen");
    }
  });
  it("test_AS_039_status_is_evaluated_per_request_so_logged_in_user_is_blocked_after_disable", () => {
    expect(guardRedirect(resolveVenueAccess(owner, "active"), "panel")).toBeNull();
    expect(guardRedirect(resolveVenueAccess(owner, "disabled"), "panel")).toBe("/iskljucen");
  });
  it("test_AS_039_other_venues_and_roles_are_not_affected", () => {
    expect(guardRedirect(resolveVenueAccess(owner, "active"), "panel")).toBeNull();
    expect(guardRedirect(resolveVenueAccess(staff, "trial"), "osoblje")).toBeNull();
    expect(guardRedirect(resolveVenueAccess({ role: "superadmin", venue_id: null }, null), "admin")).toBeNull();
    expect(homeFor(resolveVenueAccess(owner, "pending"))).toBe("/na-cekanju");
  });
  it("test_AS_039_non_disabled_users_are_not_shown_the_screen", async () => {
    access.value = { kind: "allowed", role: "owner" } as never;
    await expect(IskljucenPage()).rejects.toThrow("REDIRECT:/panel");
    access.value = { kind: "anonymous" };
    await expect(IskljucenPage()).rejects.toThrow("REDIRECT:/prijava");
    access.value = { kind: "pending" };
    await expect(IskljucenPage()).rejects.toThrow("REDIRECT:/na-cekanju");
  });
});
