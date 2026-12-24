import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const state = vi.hoisted(() => ({ result: { data: [] as unknown[], error: null as unknown }, role: vi.fn(), sentry: vi.fn() }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "sr",
  getTranslations: async () => (key: string) => (sr.AdminTrialExpiring as Record<string, string>)[key],
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole: state.role }));
vi.mock("@sentry/nextjs", () => ({ captureException: state.sentry }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({
      select: () => {
        const q: Record<string, unknown> = {};
        q.order = () => q;
        q.or = () => q;
        q.range = async (from: number) => (from === 0 ? state.result : { data: [], error: null });
        return q;
      },
    }),
  }),
}));

import { TrialExpiring, TrialExpiringSkeleton } from "@/components/admin/trial-expiring";

const inDays = (d: number) => new Date(Date.now() + d * 86_400_000 + 3_600_000).toISOString();
const row = (name: string, status: string, trial: string | null) => ({ id: name, name, status, trial_ends_at: trial, paid_until: null, created_at: "2026-12-01T10:00:00Z" });

beforeEach(() => {
  state.result = { data: [], error: null };
  state.role.mockReset().mockResolvedValue({ kind: "superadmin" });
  state.sentry.mockReset();
});
afterEach(cleanup);

describe("TrialExpiring", () => {
  it("test_AS_053_lists_expiring_trials_in_date_order_and_hides_others", async () => {
    state.result = { data: [row("Kasno", "trial", inDays(5)), row("Rano", "trial", inDays(1)), row("Daleko", "trial", inDays(20))], error: null };
    render(await TrialExpiring());
    const items = screen.getAllByTestId("trial-expiring-item");
    expect(items.map((i) => i.querySelector("span")!.textContent)).toEqual(["Rano", "Kasno"]);
    expect(screen.queryByText("Daleko")).toBeNull();
  });
  it("test_AS_053_empty_state", async () => {
    render(await TrialExpiring());
    expect(screen.getByTestId("trial-expiring-empty")).toHaveTextContent("Nijedna proba");
  });
  it("test_AS_053_error_state_reports_to_sentry", async () => {
    state.result = { data: [], error: { message: "x" } };
    render(await TrialExpiring());
    expect(screen.getByTestId("trial-expiring-error")).toBeInTheDocument();
    expect(state.sentry).toHaveBeenCalled();
  });
  it("test_AS_053_requires_admin_role_and_skeleton_renders", async () => {
    state.role.mockRejectedValue(new Error("forbidden"));
    await expect(TrialExpiring()).rejects.toThrow();
    render(<TrialExpiringSkeleton />);
    expect(screen.getByTestId("trial-expiring-skeleton")).toBeInTheDocument();
  });
});
