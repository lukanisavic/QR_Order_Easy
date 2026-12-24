import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const state = vi.hoisted(() => ({ result: { data: [] as unknown[], error: null as unknown }, role: vi.fn() }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "sr",
  getTranslations: async () => (key: string) =>
    key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], sr.AdminVenues) as string,
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole: state.role }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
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
vi.mock("@/app/admin/lokali/[id]/actions", () => ({ decideVenueAction: vi.fn(), changeVenuePlanAction: vi.fn() }));
vi.mock("@/components/admin/venue-actions", () => ({ VenueActions: () => null }));
vi.mock("@/components/admin/venue-plan-actions", () => ({ VenuePlanActions: () => null }));

import { VenuesSection } from "@/components/admin/venues-section";

const row = (name: string, status: string, trial: string | null, paid: string | null) => ({
  id: name, name, status, trial_ends_at: trial, paid_until: paid, created_at: "2026-12-01T10:00:00Z",
});

beforeEach(() => {
  state.result = { data: [], error: null };
  state.role.mockReset().mockResolvedValue({ kind: "superadmin" });
});
afterEach(cleanup);

describe("kartica lokala: plaćeno do", () => {
  it("test_AS_187_paid_venue_card_shows_paid_until_date_and_no_trial_row", async () => {
    state.result = { data: [row("Placen", "active", "2026-12-01T10:00:00Z", "2099-03-15")], error: null };
    render(await VenuesSection({ query: "" }));
    const card = screen.getByTestId("venue-card");
    expect(within(card).getByTestId("venue-paid-until")).toHaveTextContent(/Plaćeno do:\s*15\.\s?3\.\s?2099/);
    expect(within(card).queryByTestId("venue-trial")).toBeNull();
    expect(within(card).queryByTestId("venue-paid-expired")).toBeNull();
  });
  it("test_AS_187_failure_expired_paid_until_shows_warning_on_card", async () => {
    state.result = { data: [row("Istekao", "active", null, "2020-01-01")], error: null };
    render(await VenuesSection({ query: "" }));
    const card = screen.getByTestId("venue-card");
    expect(within(card).getByTestId("venue-paid-expired")).toHaveTextContent("istekao");
  });
  it("test_AS_187_trial_card_shows_trial_row_not_paid_row", async () => {
    state.result = { data: [row("Proba", "trial", "2026-12-20T12:00:00Z", null)], error: null };
    render(await VenuesSection({ query: "" }));
    const card = screen.getByTestId("venue-card");
    expect(within(card).getByTestId("venue-trial")).toBeInTheDocument();
    expect(within(card).queryByTestId("venue-paid-until")).toBeNull();
  });
  it("test_AS_187_pending_card_shows_no_trial_row_even_with_trial_date_by_design", async () => {
    state.result = { data: [row("Na cekanju", "pending", "2026-12-20T12:00:00Z", null)], error: null };
    render(await VenuesSection({ query: "" }));
    const card = screen.getByTestId("venue-card");
    expect(within(card).queryByTestId("venue-trial")).toBeNull();
    expect(within(card).queryByTestId("venue-paid-until")).toBeNull();
  });
  it("test_AS_187_disabled_card_hides_trial_row", async () => {
    state.result = { data: [row("Ugasen", "disabled", null, null)], error: null };
    render(await VenuesSection({ query: "" }));
    expect(screen.queryByTestId("venue-trial")).toBeNull();
  });
});
