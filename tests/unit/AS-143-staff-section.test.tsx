// F063: server komponenta — prazno stanje, lista, greška, bez pristupa.
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({ access: { kind: "allowed", venueId: "v1" } as Record<string, unknown>, res: { data: [] as { id: string; username: string }[] | null, error: null as unknown }, eq: [] as [string, unknown][] }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (k: string) => k }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/app/panel/zaposleni/actions", () => ({ createStaffAction: vi.fn(), setStaffPasswordAction: vi.fn(), removeStaffAction: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => {
      const q: Record<string, unknown> = {
        select: () => q,
        eq: (c: string, v: unknown) => (m.eq.push([c, v]), q),
        order: async () => m.res,
      };
      return q;
    },
  }),
}));
import { StaffSection } from "@/components/panel/staff-section";

const show = async () =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      {await StaffSection()}
    </NextIntlClientProvider>,
  );
beforeEach(() => {
  m.access = { kind: "allowed", venueId: "v1" };
  m.res = { data: [], error: null };
  m.eq = [];
});

afterEach(cleanup);
describe("F063 StaffSection", () => {
  it("test_AS_143_empty_state_has_message_and_form", async () => {
    await show();
    expect(screen.getByTestId("staff-empty")).toBeInTheDocument();
    expect(screen.getByTestId("staff-form")).toBeInTheDocument();
  });
  it("test_AS_143_lists_only_staff_of_current_venue", async () => {
    m.res = { data: [{ id: "1", username: "ana" }, { id: "2", username: "ivo" }], error: null };
    await show();
    expect(screen.getAllByTestId("staff-row").map((r) => r.querySelector("span")?.textContent)).toEqual(["ana", "ivo"]);
    expect(m.eq).toEqual([["venue_id", "v1"], ["role", "staff"]]);
  });
  it("test_AS_143_load_error_is_shown", async () => {
    m.res = { data: null, error: { message: "x" } };
    await show();
    expect(screen.getByTestId("staff-load-error")).toBeInTheDocument();
  });
  it("test_AS_143_renders_nothing_without_access", async () => {
    m.access = { kind: "anonymous" };
    expect(await StaffSection()).toBeNull();
  });
});
