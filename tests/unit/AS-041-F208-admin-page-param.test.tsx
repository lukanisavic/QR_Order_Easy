// F208: ?page= i ?q= iz adrese /admin stižu do liste lokala (bez toga se lokali poslije 24. ne vide).
import { cleanup, render, screen } from "@testing-library/react";
import { Suspense } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => (sr.Areas as unknown as Record<string, string>)[key],
}));
vi.mock("@/components/auth/page-guard", () => ({ PageGuard: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/lib/auth/logout", () => ({ logout: vi.fn() }));
const list = vi.hoisted(() => vi.fn());
vi.mock("@/components/admin/venues-section", () => ({
  VenuesSection: (props: { query: string; page?: number }) => {
    list(props);
    return <div data-testid="list">{`${props.query}|${props.page}`}</div>;
  },
  VenuesSkeleton: () => null,
}));
vi.mock("@/components/admin/trial-expiring", () => ({ TrialExpiring: () => null, TrialExpiringSkeleton: () => null }));
vi.mock("@/components/admin/global-stats", () => ({ GlobalStats: () => null, GlobalStatsSkeleton: () => null }));

import { act } from "react";
import AdminPage from "@/app/admin/page";

afterEach(() => {
  cleanup();
  list.mockClear();
});

describe("AS-041 stranica lista lokala", () => {
  it.each([
    [{ page: "2" }, "|2"],
    [{ page: "3", q: "kafana" }, "kafana|3"],
    [{ page: ["4", "9"] }, "|4"],
    [{ page: "x" }, "|1"],
  ])("test_AS_041_page_parameter_reaches_the_venue_list %j", async (params, expected) => {
    const page = await AdminPage({ searchParams: Promise.resolve(params) });
    await act(async () => {
      render(<Suspense>{page}</Suspense>);
    });
    expect(await screen.findByTestId("list")).toHaveTextContent(expected);
  });
});
