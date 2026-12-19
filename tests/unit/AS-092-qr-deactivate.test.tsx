import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  revalidate: vi.fn(),
  sentry: vi.fn(),
  calls: [] as { op: string; arg?: unknown; eq: [string, unknown][] }[],
  err: null as unknown,
  empty: false,
  throwOnCreate: false,
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: m.sentry, captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => {
    if (m.throwOnCreate) throw new Error("net");
    return {
      from: () => ({
        update: (arg: unknown) => {
          const rec = { op: "update", arg, eq: [] as [string, unknown][] };
          m.calls.push(rec);
          const q: Record<string, unknown> = {
            eq: (c: string, v: unknown) => {
              rec.eq.push([c, v]);
              return q;
            },
            select: async () => ({ data: m.err || m.empty ? (m.err ? null : []) : [{ id: "x" }], error: m.err }),
          };
          return q;
        },
      }),
    };
  },
}));

import { setTableActiveAction } from "@/app/panel/stolovi/actions";
import { TablesManager, type TableActions, type TableItem } from "@/components/panel/tables-manager";

const ID = "22222222-2222-4222-8222-222222222222";
beforeEach(() => {
  m.calls = [];
  m.err = null;
  m.empty = false;
  m.throwOnCreate = false;
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("setTableActiveAction", () => {
  it("test_AS_092_deactivate_updates_only_is_active_scoped_by_id_and_venue", async () => {
    expect(await setTableActiveAction({ id: ID, active: false })).toEqual({ ok: true });
    expect(m.calls).toEqual([{ op: "update", arg: { is_active: false }, eq: [["id", ID], ["venue_id", "v1"]] }]);
    expect(m.revalidate).toHaveBeenCalledWith("/panel/stolovi");
  });
  it("test_AS_093_reactivate_does_not_touch_token", async () => {
    expect(await setTableActiveAction({ id: ID, active: true })).toEqual({ ok: true });
    expect(m.calls[0].arg).toEqual({ is_active: true });
    expect(Object.keys(m.calls[0].arg as object)).not.toContain("token");
  });
  it("test_AS_092_failure_invalid_input_no_write", async () => {
    expect(await setTableActiveAction({ id: "nije-uuid", active: false })).toEqual({ ok: false, error: "invalidInput" });
    expect(await setTableActiveAction({ id: ID, active: "da" })).toEqual({ ok: false, error: "invalidInput" });
    expect(m.calls).toEqual([]);
  });
  it("test_AS_092_failure_staff_anonymous_forbidden_no_write", async () => {
    for (const a of [{ kind: "allowed", role: "staff", venueId: "v1" }, { kind: "anonymous" }]) {
      m.access = a;
      expect(await setTableActiveAction({ id: ID, active: false })).toEqual({ ok: false, error: "forbidden" });
    }
    expect(m.calls).toEqual([]);
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_092_failure_other_venue_table_not_found_no_revalidate", async () => {
    m.empty = true;
    expect(await setTableActiveAction({ id: ID, active: false })).toEqual({ ok: false, error: "notFound" });
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_092_failure_db_error_and_network_go_to_sentry", async () => {
    m.err = new Error("db");
    expect(await setTableActiveAction({ id: ID, active: false })).toEqual({ ok: false, error: "generic" });
    m.err = null;
    m.throwOnCreate = true;
    expect(await setTableActiveAction({ id: ID, active: false })).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalledTimes(2);
  });
});

const acts = (): TableActions => ({
  add: vi.fn().mockResolvedValue({ ok: true }),
  rename: vi.fn().mockResolvedValue({ ok: true }),
  remove: vi.fn().mockResolvedValue({ ok: true }),
  setActive: vi.fn().mockResolvedValue({ ok: true }),
});
const T = (over: Partial<TableItem> = {}): TableItem => ({ id: "t1", name: "Sto 1", number: 1, token: "aaaaaaaaaaaaaaaaaaaaaa", isActive: true, ...over });
const setup = (tables: TableItem[], a: TableActions) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <TablesManager tables={tables} actions={a} />
    </NextIntlClientProvider>,
  );

describe("TablesManager active toggle", () => {
  it("test_AS_092_active_table_shows_status_and_deactivate_calls_action", async () => {
    const a = acts();
    setup([T()], a);
    expect(screen.getByTestId("table-active-status").textContent).toBe("Aktivan");
    fireEvent.click(screen.getByRole("button", { name: "Deaktiviraj QR kod za Sto 1" }));
    await waitFor(() => expect(a.setActive).toHaveBeenCalledWith({ id: "t1", active: false }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("QR kod je deaktiviran."));
  });
  it("test_AS_093_inactive_table_shows_status_and_activate_calls_action", async () => {
    const a = acts();
    setup([T({ isActive: false })], a);
    expect(screen.getByTestId("table-active-status").textContent).toBe("Neaktivan");
    fireEvent.click(screen.getByRole("button", { name: "Aktiviraj QR kod za Sto 1" }));
    await waitFor(() => expect(a.setActive).toHaveBeenCalledWith({ id: "t1", active: true }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("QR kod je aktiviran."));
  });
  it("test_AS_092_failure_action_error_and_network_show_toast", async () => {
    const a = acts();
    a.setActive = vi.fn().mockResolvedValueOnce({ ok: false, error: "forbidden" }).mockRejectedValueOnce(new Error("net"));
    setup([T()], a);
    fireEvent.click(screen.getByTestId("table-active-toggle"));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Nemate dozvolu za ovu radnju."));
    // Prvi toast stiže dok je tranzicija još u toku (dugme onemogućeno); čekamo da se oslobodi, inače je drugi klik izgubljen.
    await waitFor(() => expect(screen.getByTestId("table-active-toggle")).toBeEnabled());
    fireEvent.click(screen.getByTestId("table-active-toggle"));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Došlo je do greške. Pokušajte ponovo."));
    expect(toast.success).not.toHaveBeenCalled();
  });
});
