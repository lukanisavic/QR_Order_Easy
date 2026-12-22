// F177 (AS-187, AS-188): ograničenje datuma "plaćeno do" (min/max) i prazno stanje koje pokriva plaćene lokale.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import sr from "../../messages/sr.json";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { VenuePlanActions, type PlanFn } from "@/components/admin/venue-plan-actions";
import { changeVenuePlan, maxPaidUntil, podgoricaToday, type PlanDeps } from "@/lib/admin/venue-plan";

afterEach(cleanup);

const ID = "11111111-1111-4111-8111-111111111111";
const deps = (now: Date): PlanDeps => ({
  isSuperadmin: async () => true,
  now: () => now,
  getVenue: async () => ({ data: { status: "trial", paid_until: null }, error: null }),
  update: vi.fn(async () => ({ data: [{ id: ID }], error: null })),
});

describe("AS-187 gornja granica datuma 'plaćeno do'", () => {
  it("test_AS_187_server_rejects_date_beyond_ten_years_and_accepts_the_boundary", async () => {
    const now = new Date("2026-12-22T10:00:00Z");
    expect(maxPaidUntil("2026-12-22")).toBe("2036-12-22");
    expect(maxPaidUntil("2028-02-29")).toBe("2038-02-28");
    expect(await changeVenuePlan(deps(now), { venueId: ID, change: "markPaid", paidUntil: "2036-12-23" })).toEqual({ ok: false, error: "invalidDate" });
    expect(await changeVenuePlan(deps(now), { venueId: ID, change: "markPaid", paidUntil: "2999-01-01" })).toEqual({ ok: false, error: "invalidDate" });
    expect(await changeVenuePlan(deps(now), { venueId: ID, change: "markPaid", paidUntil: "2036-12-22" })).toEqual({ ok: true, change: "markPaid" });
  });
  it("test_AS_187_date_input_has_min_today_and_max_ten_years_and_out_of_range_is_not_submitted", async () => {
    const change = vi.fn<PlanFn>();
    render(
      <NextIntlClientProvider locale="sr" messages={sr}>
        <VenuePlanActions venueId="v1" venueName="Roma" status="trial" paidUntil={null} change={change} />
      </NextIntlClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Aktivan (plaćen)" }));
    const input = (await screen.findByLabelText("Plaćeno do (datum)")) as HTMLInputElement;
    const today = podgoricaToday(new Date());
    expect(input.min).toBe(today);
    expect(input.max).toBe(maxPaidUntil(today));
    fireEvent.change(input, { target: { value: "2999-01-01" } });
    fireEvent.click(screen.getByRole("button", { name: /Potvrdi|Sačuvaj|Aktiviraj|Da/ }));
    expect(change).not.toHaveBeenCalled();
    expect(await screen.findByTestId("paid-date-error")).toBeInTheDocument();
  });
});

describe("AS-188 prazno stanje liste koja ističe", () => {
  it("test_AS_188_empty_text_mentions_paid_period_not_only_trial_in_both_languages", () => {
    expect(sr.AdminTrialExpiring.empty).toMatch(/plaćeni/i);
    expect(en.AdminTrialExpiring.empty).toMatch(/paid/i);
  });
});
