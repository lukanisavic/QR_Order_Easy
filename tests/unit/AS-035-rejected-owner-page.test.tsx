import { cleanup, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import sr from "../../messages/sr.json";

const access = vi.hoisted(() => ({ value: { kind: "anonymous" } as { kind: string; role?: string } }));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => (sr.Rejected as Record<string, string>)[key],
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => access.value }));
vi.mock("@/lib/auth/logout", () => ({ logout: vi.fn() }));

import { OdbijenContent } from "@/app/odbijen/content";
import { homeFor } from "@/lib/auth/roles";

beforeEach(() => cleanup());

describe("AS-035 /odbijen zaštićena stranica", () => {
  it("test_AS_035_anonymous_after_logout_is_sent_to_login", async () => {
    access.value = { kind: "anonymous" };
    await expect(OdbijenContent()).rejects.toThrow("REDIRECT:/prijava");
  });
  it("test_AS_035_rejected_owner_sees_message_and_logout_button", async () => {
    access.value = { kind: "rejected", role: "owner" };
    render(await OdbijenContent());
    expect(screen.getByRole("heading")).toHaveTextContent("Zahtjev nije odobren");
    expect(screen.getByRole("button", { name: "Odjavi se" })).toBeInTheDocument();
  });
  it("test_AS_035_other_users_are_sent_to_their_own_home", async () => {
    for (const [a, to] of [
      [{ kind: "pending", role: "owner" }, "/na-cekanju"],
      [{ kind: "allowed", role: "owner" }, "/panel"],
      [{ kind: "rejected", role: "staff" }, "/na-cekanju"],
      [{ kind: "disabled" }, "/iskljucen"],
    ] as const) {
      access.value = a;
      await expect(OdbijenContent()).rejects.toThrow(`REDIRECT:${to}`);
    }
  });
  it("test_AS_035_home_for_rejected_owner_is_odbijen_and_staff_stays_on_pending_screen", () => {
    expect(homeFor({ kind: "rejected", role: "owner", venueId: "v" } as never)).toBe("/odbijen");
    expect(homeFor({ kind: "rejected", role: "staff", venueId: "v" } as never)).toBe("/na-cekanju");
  });
  it("test_AS_035_rejected_texts_exist_in_serbian_and_english", () => {
    for (const bundle of [sr.Rejected, en.Rejected] as Record<string, string>[]) {
      expect(bundle.title).toBeTruthy();
      expect(bundle.body).toBeTruthy();
      expect(bundle.logout).toBeTruthy();
    }
    expect(en.Rejected.title).toBe("Request not approved");
  });
});
