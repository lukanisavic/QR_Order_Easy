// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ signOut: vi.fn(async () => ({})), access: { kind: "anonymous" } as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      signOut: m.signOut,
      getUser: async () => ({ data: { user: m.access && (m.access as { kind: string }).kind !== "anonymous" ? { id: "u" } : null } }),
    },
    from: (t: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({
          data: t === "profiles" ? (m.access as { profile?: unknown }).profile ?? null : { status: "active" },
        }),
      };
      return q;
    },
  }),
}));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (k: string) => k }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import { logout } from "@/lib/auth/logout";
import { AdminLayoutContent as AdminLayout } from "@/app/admin/layout-content";
import { PanelLayoutContent as PanelLayout } from "@/app/panel/layout-content";
import { OsobljeLayoutContent as OsobljeLayout } from "@/app/osoblje/layout-content";

const as = (role: string | null) => {
  m.access = role === null ? { kind: "anonymous" } : { kind: "x", profile: { role, venue_id: role === "superadmin" ? null : "v" } };
};
const run = (L: (p: { children: React.ReactNode }) => Promise<unknown>) => L({ children: null });

describe("odjava i layouti", () => {
  beforeEach(() => vi.clearAllMocks());
  it("test_AS_035_logout_signs_out_and_goes_to_login", async () => {
    await expect(logout()).rejects.toThrow("REDIRECT:/prijava");
    expect(m.signOut).toHaveBeenCalledTimes(1);
  });
  it("test_AS_035_after_logout_protected_layouts_redirect_to_login", async () => {
    as(null);
    for (const L of [AdminLayout, PanelLayout, OsobljeLayout]) await expect(run(L)).rejects.toThrow("REDIRECT:/prijava");
  });
  it("test_AS_036_anonymous_cannot_open_any_panel_layout", async () => {
    as(null);
    await expect(run(AdminLayout)).rejects.toThrow("REDIRECT:/prijava");
    await expect(run(PanelLayout)).rejects.toThrow("REDIRECT:/prijava");
    await expect(run(OsobljeLayout)).rejects.toThrow("REDIRECT:/prijava");
  });
  it("test_AS_037_owner_and_staff_layout_admin_redirects", async () => {
    as("owner");
    await expect(run(AdminLayout)).rejects.toThrow("REDIRECT:/panel");
    as("staff");
    await expect(run(AdminLayout)).rejects.toThrow("REDIRECT:/osoblje");
    as("superadmin");
    await expect(run(AdminLayout)).resolves.toBeDefined();
  });
  it("test_AS_038_staff_panel_layout_redirects_to_osoblje", async () => {
    as("staff");
    await expect(run(PanelLayout)).rejects.toThrow("REDIRECT:/osoblje");
    await expect(run(OsobljeLayout)).resolves.toBeDefined();
    as("owner");
    await expect(run(PanelLayout)).resolves.toBeDefined();
    await expect(run(OsobljeLayout)).rejects.toThrow("REDIRECT:/panel");
  });
});
