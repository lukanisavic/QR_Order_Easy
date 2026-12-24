import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const state = vi.hoisted(() => ({ result: { data: [] as unknown[], error: null as unknown }, role: vi.fn(), sentry: vi.fn() }));

vi.mock("next-intl/server", () => ({
  getLocale: async () => "sr",
  getTranslations: async () => (key: string) =>
    key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], sr.AdminVenues) as string,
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

vi.mock("@/app/admin/lokali/[id]/actions", () => ({ decideVenueAction: vi.fn(), changeVenuePlanAction: vi.fn() }));
vi.mock("@/components/admin/venue-actions", () => ({ VenueActions: () => null }));
vi.mock("@/components/admin/venue-plan-actions", () => ({ VenuePlanActions: () => null }));

import { VenuesSection, VenuesSkeleton } from "@/components/admin/venues-section";

const row = (name: string, status: string, trial: string | null = null) => ({
  id: name, name, status, trial_ends_at: trial, paid_until: null, created_at: "2026-12-01T10:00:00Z",
});

beforeEach(() => {
  state.result = { data: [], error: null };
  state.role.mockReset().mockResolvedValue({ kind: "superadmin" });
  state.sentry.mockReset();
});
afterEach(cleanup);

describe("VenuesSection", () => {
  it("test_AS_041_shows_card_with_name_status_and_trial_end", async () => {
    state.result = { data: [row("Caffe Uno", "trial", "2026-12-20T12:00:00Z")], error: null };
    render(await VenuesSection({ query: "" }));
    const card = screen.getByTestId("venue-card");
    expect(card).toHaveTextContent("Caffe Uno");
    expect(within(card).getByTestId("venue-status")).toHaveTextContent("Proba");
    expect(within(card).getByTestId("venue-trial")).toHaveTextContent(/20\.\s?12\.\s?2026/);
  });
  it("test_AS_041_venue_without_trial_shows_placeholder", async () => {
    state.result = { data: [row("Bez probe", "trial")], error: null };
    render(await VenuesSection({ query: "" }));
    expect(screen.getByTestId("venue-trial")).toHaveTextContent("nema probe");
  });
  it("test_AS_042_pending_in_separate_flagged_section", async () => {
    state.result = { data: [row("Aktivni", "active"), row("Novi", "pending")], error: null };
    render(await VenuesSection({ query: "" }));
    const pending = screen.getByTestId("venues-pending");
    expect(within(pending).getByText("Novi")).toBeInTheDocument();
    expect(within(pending).queryByText("Aktivni")).toBeNull();
    expect(within(pending).getByTestId("venue-pending-flag")).toHaveTextContent("Čeka odobrenje");
    expect(within(screen.getByTestId("venues-all")).getByText("Aktivni")).toBeInTheDocument();
  });
  it("test_AS_056_query_filters_by_name", async () => {
    state.result = { data: [row("Roma", "active"), row("Napoli", "pending")], error: null };
    render(await VenuesSection({ query: "rom" }));
    expect(screen.getByText("Roma")).toBeInTheDocument();
    expect(screen.queryByText("Napoli")).toBeNull();
    expect(screen.queryByTestId("venues-pending")).toBeNull();
    expect(screen.getByLabelText(sr.AdminVenues.searchLabel)).toHaveValue("rom");
  });
  it("test_AS_056_no_match_shows_no_results_message", async () => {
    state.result = { data: [row("Roma", "active")], error: null };
    render(await VenuesSection({ query: "zzz" }));
    expect(screen.getByTestId("venues-no-results")).toBeInTheDocument();
  });
  it("test_AS_041_empty_state", async () => {
    render(await VenuesSection({ query: "" }));
    expect(screen.getByTestId("venues-empty")).toHaveTextContent("Još nema");
  });
  it("test_AS_041_error_state_reports_to_sentry", async () => {
    state.result = { data: [], error: new Error("net") };
    render(await VenuesSection({ query: "" }));
    expect(screen.getByRole("alert")).toHaveTextContent("ne mogu učitati");
    expect(state.sentry).toHaveBeenCalledOnce();
  });
  it("test_AS_041_forbidden_role_throws_before_any_query", async () => {
    state.role.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(VenuesSection({ query: "" })).rejects.toThrow("NEXT_REDIRECT");
  });
  it("test_AS_041_skeleton_renders", () => {
    render(<VenuesSkeleton />);
    expect(screen.getByTestId("venues-skeleton")).toBeInTheDocument();
  });
  it("test_AS_056_durda_finds_stroked_name_in_rendered_list", async () => {
    state.result = { data: [row("Đurđa", "active"), row("Roma", "active")], error: null };
    render(await VenuesSection({ query: "durda" }));
    expect(screen.getAllByTestId("venue-card")).toHaveLength(1);
    expect(screen.getByTestId("venue-card")).toHaveTextContent("Đurđa");
  });
  it("test_AS_041_list_is_paged_and_pager_links_keep_query", async () => {
    state.result = { data: Array.from({ length: 30 }, (_, i) => row(`Lokal ${String(i).padStart(2, "0")}`, "active")), error: null };
    render(await VenuesSection({ query: "lokal", page: 2 }));
    expect(screen.getAllByTestId("venue-card")).toHaveLength(6);
    expect(screen.getByTestId("venues-page")).toHaveTextContent("2 / 2");
    expect(screen.getByTestId("venues-prev")).toHaveAttribute("href", "?q=lokal");
    expect(screen.queryByTestId("venues-next")).toBeNull();
  });
  it("test_AS_041_no_pager_when_one_page", async () => {
    state.result = { data: [row("Roma", "active")], error: null };
    render(await VenuesSection({ query: "" }));
    expect(screen.queryByTestId("venues-pager")).toBeNull();
  });
});
