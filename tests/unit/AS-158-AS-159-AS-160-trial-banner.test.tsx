// F066: TrialBanner server komponenta.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  row: { data: { status: "trial", trial_ends_at: null as string | null }, error: null as unknown } as { data: unknown; error: unknown },
  eqs: [] as [string, unknown][],
  tables: [] as string[],
}));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "sr",
  getTranslations: async () => (k: string, v?: { count: number }) => ((sr.PanelTrial as Record<string, string>)[k] ?? k).replace("{count}", String(v?.count ?? "")),
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ from: (t: string) => { m.tables.push(t); return { select: () => ({ eq: (c: string, v: unknown) => { m.eqs.push([c, v]); return { maybeSingle: async () => m.row }; } }) }; } }),
}));
import { TrialBanner } from "@/components/panel/trial-banner";

const inDays = (d: number) => new Date(Date.now() + d * 86_400_000 + 3_600_000).toISOString();
const show = async () => render(await TrialBanner());
const setRow = (status: string, ends: string | null) => { m.row = { data: { status, trial_ends_at: ends }, error: null }; };

beforeEach(() => {
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
  setRow("trial", inDays(20));
  m.eqs.length = 0;
  m.tables.length = 0;
});
afterEach(cleanup);

describe("TrialBanner", () => {
  it("test_AS_158_owner_sees_days_left_without_warning", async () => {
    await show();
    expect(screen.getByTestId("trial-days-left").textContent).toMatch(/20|21/);
    expect(screen.queryByTestId("trial-warning")).toBeNull();
    expect(screen.getByTestId("trial-banner").getAttribute("data-state")).toBe("running");
  });
  it("test_AS_159_warning_visible_within_7_days", async () => {
    setRow("trial", inDays(3));
    await show();
    expect(screen.getByTestId("trial-warning").textContent).toContain("uskoro ističe");
    expect(screen.getByTestId("trial-banner").getAttribute("role")).toBe("alert");
  });
  it("test_AS_159_last_day_shows_today_message", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-06-15T08:00:00Z")); // podne u Podgorici
      setRow("trial", "2026-06-15T18:00:00Z"); // isti kalendarski dan
      await show();
      expect(screen.getByTestId("trial-days-left").textContent).toBe(sr.PanelTrial.lastDay);
      expect(screen.getByTestId("trial-banner").getAttribute("data-state")).toBe("warning");
      expect(screen.getByTestId("trial-warning")).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
  it("test_AS_158_serbian_singular_and_few_forms_are_used_for_21_and_22_days", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-06-15T08:00:00Z"));
      setRow("trial", "2026-07-06T18:00:00Z"); // 21 dan
      await show();
      expect(screen.getByTestId("trial-days-left").textContent).toBe("Proba: preostao je 21 dan.");
      cleanup();
      setRow("trial", "2026-07-07T18:00:00Z"); // 22 dana
      await show();
      expect(screen.getByTestId("trial-days-left").textContent).toBe("Proba: preostala su 22 dana.");
    } finally {
      vi.useRealTimers();
    }
  });
  it("test_AS_160_expired_trial_shows_notice_and_does_not_switch_venue_off", async () => {
    setRow("trial", "2020-01-01T00:00:00Z");
    await show();
    expect(screen.getByTestId("trial-banner").getAttribute("data-state")).toBe("expired");
    expect(screen.getByTestId("trial-banner").textContent).toContain("Lokal radi");
    // samo čitanje: nikakvo pisanje (jedan from("venues") upit, bez update-a)
    expect(m.tables).toEqual(["venues"]);
  });
  it("test_AS_158_only_current_venue_is_queried", async () => {
    await show();
    expect(m.eqs).toEqual([["id", "v1"]]);
  });
  it("test_AS_158_hidden_for_paid_venue_and_non_allowed_access_and_errors", async () => {
    setRow("active", null);
    expect((await show()).container.innerHTML).toBe("");
    m.access = { kind: "pending", role: "owner", venueId: "v1" };
    setRow("trial", inDays(2));
    expect((await show()).container.innerHTML).toBe("");
    m.access = { kind: "allowed", role: "owner", venueId: "v1" };
    m.row = { data: null, error: { message: "x" } };
    expect((await show()).container.innerHTML).toBe("");
    m.row = { data: null, error: null };
    expect((await show()).container.innerHTML).toBe("");
  });
});
