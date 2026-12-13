import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { VenuePlanActions, type PlanFn } from "@/components/admin/venue-plan-actions";

const setup = (change: PlanFn, status: "trial" | "active" | "disabled" = "trial") =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <VenuePlanActions venueId="v1" venueName="Roma" status={status} paidUntil={null} change={change} />
    </NextIntlClientProvider>,
  );
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("VenuePlanActions", () => {
  it("test_AS_046_disable_requires_confirmation", async () => {
    const change = vi.fn<PlanFn>().mockResolvedValue({ ok: true, change: "disable" });
    setup(change);
    fireEvent.click(screen.getByRole("button", { name: "Isključi" }));
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Da, isključi" }));
    await waitFor(() => expect(change).toHaveBeenCalledWith({ venueId: "v1", change: "disable" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });
  it("test_AS_046_cancel_does_not_disable", async () => {
    const change = vi.fn<PlanFn>();
    setup(change);
    fireEvent.click(screen.getByRole("button", { name: "Isključi" }));
    fireEvent.click(await screen.findByRole("button", { name: "Otkaži" }));
    expect(change).not.toHaveBeenCalled();
  });
  it("test_AS_048_disabled_venue_shows_enable_button", async () => {
    const change = vi.fn<PlanFn>().mockResolvedValue({ ok: true, change: "enable" });
    setup(change, "disabled");
    expect(screen.queryByRole("button", { name: "Isključi" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Uključi" }));
    await waitFor(() => expect(change).toHaveBeenCalledWith({ venueId: "v1", change: "enable" }));
  });
  it("test_AS_049_disabled_venue_has_no_mark_paid_button", () => {
    setup(vi.fn<PlanFn>(), "disabled");
    expect(screen.queryByRole("button", { name: "Aktivan (plaćen)" })).toBeNull();
  });
  it("test_AS_049_mark_paid_sends_date", async () => {
    const change = vi.fn<PlanFn>().mockResolvedValue({ ok: true, change: "markPaid" });
    setup(change);
    fireEvent.click(screen.getByRole("button", { name: "Aktivan (plaćen)" }));
    fireEvent.change(await screen.findByLabelText("Plaćeno do (datum)"), { target: { value: "2027-03-31" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(change).toHaveBeenCalledWith({ venueId: "v1", change: "markPaid", paidUntil: "2027-03-31" }));
  });
  it("test_AS_049_failure_empty_date_shows_field_error_and_no_call", async () => {
    const change = vi.fn<PlanFn>();
    setup(change);
    fireEvent.click(screen.getByRole("button", { name: "Aktivan (plaćen)" }));
    fireEvent.click(await screen.findByRole("button", { name: "Sačuvaj" }));
    expect(await screen.findByTestId("paid-date-error")).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
  });
  it("test_AS_049_failure_server_invalid_date_shows_field_error", async () => {
    setup(vi.fn<PlanFn>().mockResolvedValue({ ok: false, error: "invalidDate" }));
    fireEvent.click(screen.getByRole("button", { name: "Aktivan (plaćen)" }));
    fireEvent.change(await screen.findByLabelText("Plaćeno do (datum)"), { target: { value: "2027-03-31" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    expect(await screen.findByTestId("paid-date-error")).toBeInTheDocument();
  });
  it("test_AS_046_failure_forbidden_and_network_show_error_toast", async () => {
    setup(vi.fn<PlanFn>().mockResolvedValue({ ok: false, error: "forbidden" }), "disabled");
    fireEvent.click(screen.getByRole("button", { name: "Uključi" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(sr.AdminVenues.planErrors.forbidden));
    cleanup();
    setup(vi.fn<PlanFn>().mockRejectedValue(new Error("net")), "disabled");
    fireEvent.click(screen.getByRole("button", { name: "Uključi" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(sr.AdminVenues.planErrors.generic));
  });
});
