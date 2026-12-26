import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { createSuperadmin, readSuperadminConfig, type SuperadminAdmin } from "@/lib/auth/create-superadmin";
import { guardRedirect } from "@/lib/auth/roles";
import type { VenueAccess } from "@/lib/auth/venue-access";

const m = vi.hoisted(() => ({ profile: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (k: string) => (sr.Areas as unknown as Record<string, string>)[k],
}));
vi.mock("@/components/panel/language-switch", () => ({ PanelLanguageSwitch: () => null }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: m.profile ? { id: "u" } : null } }) },
    from: (t: string) => {
      const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: t === "profiles" ? m.profile : { status: "active" } }) };
      return q;
    },
  }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin",
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));
import { AdminLayoutContent as AdminLayout } from "@/app/admin/layout-content";

afterEach(cleanup);

const good = {
  NEXT_PUBLIC_SUPABASE_URL: "http://x",
  SUPABASE_SECRET_KEY: "k",
  SUPERADMIN_USERNAME: "Boss",
  SUPERADMIN_EMAIL: "Boss@Example.com",
  SUPERADMIN_PASSWORD: "longenough1",
};

describe("AS-037 pristup superadmin panelu", () => {
  it("test_AS_037_owner_and_staff_are_redirected_superadmin_sees_nav", async () => {
    m.profile = { role: "owner", venue_id: "v" };
    await expect(AdminLayout({ children: null })).rejects.toThrow("REDIRECT:/panel");
    m.profile = { role: "staff", venue_id: "v" };
    await expect(AdminLayout({ children: null })).rejects.toThrow("REDIRECT:/osoblje");
    m.profile = null;
    await expect(AdminLayout({ children: null })).rejects.toThrow("REDIRECT:/prijava");
    m.profile = { role: "superadmin", venue_id: null };
    render(await AdminLayout({ children: <p>sadrzaj</p> }));
    expect(screen.getByRole("navigation", { name: "Navigacija superadmina" })).toBeInTheDocument();
    expect(screen.getByText("sadrzaj")).toBeInTheDocument();
  });
  it("test_AS_037_pending_or_disabled_owner_and_unknown_role_never_enter_admin", () => {
    const cases: VenueAccess[] = [
      { kind: "pending", role: "owner", venueId: "v" },
      { kind: "rejected", role: "owner", venueId: "v" },
      { kind: "disabled", role: "staff", venueId: "v" },
      { kind: "no-profile" },
      { kind: "anonymous" },
    ];
    for (const c of cases) expect(guardRedirect(c, "admin")).not.toBeNull();
  });
});

describe("AS-037 skripta za nalog superadmina", () => {
  it("test_AS_037_config_names_missing_variable_without_values", () => {
    const r = readSuperadminConfig({ ...good, SUPERADMIN_PASSWORD: "" });
    expect(r).toEqual({ ok: false, missing: ["SUPERADMIN_PASSWORD"], invalid: [] });
    expect(JSON.stringify(r)).not.toContain("longenough1");
  });
  it("test_AS_037_config_rejects_invalid_and_normalises", () => {
    const bad = readSuperadminConfig({ ...good, SUPERADMIN_EMAIL: "nije-mejl", SUPERADMIN_PASSWORD: "kratko" });
    expect(bad).toMatchObject({ ok: false, invalid: expect.arrayContaining(["SUPERADMIN_EMAIL", "SUPERADMIN_PASSWORD"]) });
    const ok = readSuperadminConfig(good);
    expect(ok.ok && ok.data.SUPERADMIN_USERNAME).toBe("boss");
    expect(ok.ok && ok.data.SUPERADMIN_EMAIL).toBe("boss@example.com");
  });

  const cfg = (readSuperadminConfig(good) as { ok: true; data: Parameters<typeof createSuperadmin>[1] }).data;
  const mk = (over: Partial<SuperadminAdmin> = {}) => {
    const calls: string[] = [];
    const a: SuperadminAdmin = {
      findProfileByUsername: async () => ({ data: null, error: null }),
      createUser: async () => (calls.push("create"), { data: { user: { id: "u1" } }, error: null }),
      deleteUser: async () => (calls.push("delete"), { error: null }),
      insertProfile: async (p) => (calls.push(`profile:${p.role}:${p.venue_id}`), { error: null }),
      ...over,
    };
    return { a, calls };
  };
  it("test_AS_037_creates_superadmin_without_venue", async () => {
    const { a, calls } = mk();
    expect(await createSuperadmin(a, cfg)).toEqual({ ok: true, status: "created", userId: "u1" });
    expect(calls).toEqual(["create", "profile:superadmin:null"]);
  });
  it("test_AS_037_rerun_is_idempotent_and_does_not_touch_other_roles", async () => {
    const same = mk({ findProfileByUsername: async () => ({ data: { id: "e", role: "superadmin" }, error: null }) });
    expect(await createSuperadmin(same.a, cfg)).toEqual({ ok: true, status: "exists", userId: "e" });
    expect(same.calls).toEqual([]);
    const other = mk({ findProfileByUsername: async () => ({ data: { id: "o", role: "owner" }, error: null }) });
    expect(await createSuperadmin(other.a, cfg)).toEqual({ ok: false, error: "usernameTakenByOtherRole" });
    expect(other.calls).toEqual([]);
  });
  it("test_AS_037_failures_map_to_errors_and_roll_back", async () => {
    const dup = mk({ createUser: async () => ({ data: { user: null }, error: { code: "email_exists" } }) });
    expect(await createSuperadmin(dup.a, cfg)).toEqual({ ok: false, error: "emailTaken" });
    const net = mk({ createUser: async () => ({ data: { user: null }, error: { message: "network" } }) });
    expect(await createSuperadmin(net.a, cfg)).toEqual({ ok: false, error: "generic" });
    const lookup = mk({ findProfileByUsername: async () => ({ data: null, error: { message: "x" } }) });
    expect(await createSuperadmin(lookup.a, cfg)).toEqual({ ok: false, error: "generic" });
    const prof = mk({ insertProfile: async () => ({ error: { message: "x" } }) });
    expect(await createSuperadmin(prof.a, cfg)).toEqual({ ok: false, error: "generic" });
    expect(prof.calls).toEqual(["create", "delete"]);
  });
});
