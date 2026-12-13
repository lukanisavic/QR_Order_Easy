import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { VenueActions, type DecideFn } from "@/components/admin/venue-actions";

const setup = (decide: DecideFn) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <VenueActions venueId="v1" venueName="Roma" decide={decide} />
    </NextIntlClientProvider>,
  );
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("VenueActions", () => {
  it("test_AS_043_approve_click_calls_action_and_shows_success_toast", async () => {
    const decide = vi.fn<DecideFn>().mockResolvedValue({ ok: true, decision: "approve" });
    setup(decide);
    fireEvent.click(screen.getByRole("button", { name: "Odobri" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(decide).toHaveBeenCalledWith("v1", "approve");
  });
  it("test_AS_045_reject_requires_confirmation_dialog_before_action", async () => {
    const decide = vi.fn<DecideFn>().mockResolvedValue({ ok: true, decision: "reject" });
    setup(decide);
    fireEvent.click(screen.getByRole("button", { name: "Odbij" }));
    expect(decide).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Da, odbij" }));
    await waitFor(() => expect(decide).toHaveBeenCalledWith("v1", "reject"));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });
  it("test_AS_045_cancel_in_dialog_does_not_reject", async () => {
    const decide = vi.fn<DecideFn>();
    setup(decide);
    fireEvent.click(screen.getByRole("button", { name: "Odbij" }));
    fireEvent.click(await screen.findByRole("button", { name: "Otkaži" }));
    expect(decide).not.toHaveBeenCalled();
  });
  it("test_AS_043_failure_error_result_shows_error_toast", async () => {
    setup(vi.fn<DecideFn>().mockResolvedValue({ ok: false, error: "forbidden" }));
    fireEvent.click(screen.getByRole("button", { name: "Odobri" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(sr.AdminVenues.decisionErrors.forbidden));
  });
  it("test_AS_043_failure_network_throw_shows_generic_toast", async () => {
    setup(vi.fn<DecideFn>().mockRejectedValue(new Error("net")));
    fireEvent.click(screen.getByRole("button", { name: "Odobri" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(sr.AdminVenues.decisionErrors.generic));
  });
});
