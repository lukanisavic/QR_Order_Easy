import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";

const create = vi.fn();
vi.mock("@/app/m/[token]/actions", () => ({ createServiceRequestAction: (i: unknown) => create(i) }));
import { ServiceButtons } from "@/components/guest/service-buttons";
import { mapServiceRpcResult, serviceRequestSchema } from "@/lib/guest/service";

const TOKEN = "t".repeat(22);
beforeEach(() => { window.localStorage.clear(); create.mockReset(); });
afterEach(cleanup);

describe("F049 zahtjevi gosta (UI)", () => {
  it("test_AS_114_call_waiter_sends_waiter_request_with_table_and_device_token_and_confirms", async () => {
    create.mockResolvedValue({ ok: true });
    render(<ServiceButtons token={TOKEN} />);
    fireEvent.click(screen.getByTestId("call-waiter"));
    await waitFor(() => expect(screen.getByTestId("service-confirmation")).toHaveTextContent("Konobar je pozvan"));
    expect(create).toHaveBeenCalledTimes(1);
    const sent = create.mock.calls[0][0];
    expect(sent.kind).toBe("waiter");
    expect(sent.token).toBe(TOKEN);
    expect(sent.deviceToken).toBe(window.localStorage.getItem("qr-device-token"));
  });

  it("test_AS_115_pay_offers_card_or_cash_and_sends_nothing_until_chosen", () => {
    render(<ServiceButtons token={TOKEN} />);
    expect(screen.queryByTestId("pay-choice")).toBeNull();
    fireEvent.click(screen.getByTestId("want-to-pay"));
    expect(screen.getByTestId("pay-card")).toHaveTextContent("Karticom");
    expect(screen.getByTestId("pay-cash")).toHaveTextContent("Kešom");
    expect(create).not.toHaveBeenCalled();
  });

  it.each([["pay-card", "pay_card"], ["pay-cash", "pay_cash"]])("test_AS_115_choosing_%s_sends_%s_request", async (testid, kind) => {
    create.mockResolvedValue({ ok: true });
    render(<ServiceButtons token={TOKEN} />);
    fireEvent.click(screen.getByTestId("want-to-pay"));
    fireEvent.click(screen.getByTestId(testid));
    await waitFor(() => expect(screen.getByTestId("service-confirmation")).toHaveTextContent("Zahtjev za plaćanje je poslat"));
    expect(create.mock.calls[0][0].kind).toBe(kind);
    expect(screen.queryByTestId("pay-choice")).toBeNull();
  });

  it("test_AS_115_cancel_closes_choice_without_request", () => {
    render(<ServiceButtons token={TOKEN} />);
    fireEvent.click(screen.getByTestId("want-to-pay"));
    fireEvent.click(screen.getByTestId("pay-cancel"));
    expect(screen.queryByTestId("pay-choice")).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });

  it("test_AS_114_failure_network_throw_shows_error_no_confirmation", async () => {
    create.mockRejectedValue(new Error("net"));
    render(<ServiceButtons token={TOKEN} />);
    fireEvent.click(screen.getByTestId("call-waiter"));
    await waitFor(() => expect(screen.getByTestId("service-error")).toHaveTextContent("Nema veze"));
    expect(screen.queryByTestId("service-confirmation")).toBeNull();
  });

  it("test_AS_114_failure_inactive_table_and_generic_errors", async () => {
    create.mockResolvedValueOnce({ ok: false, error: "table_inactive" }).mockResolvedValueOnce({ ok: false, error: "unknown" });
    render(<ServiceButtons token={TOKEN} />);
    fireEvent.click(screen.getByTestId("call-waiter"));
    await waitFor(() => expect(screen.getByTestId("service-error")).toHaveTextContent("nije dostupno"));
    fireEvent.click(screen.getByTestId("call-waiter"));
    await waitFor(() => expect(screen.getByTestId("service-error")).toHaveTextContent("Zahtjev nije poslat"));
  });
});

describe("F049 logika", () => {
  it("test_AS_115_schema_rejects_invalid_kind_and_short_tokens", () => {
    const base = { token: TOKEN, deviceToken: "dev-12345678" };
    expect(serviceRequestSchema.safeParse({ ...base, kind: "pay_cash" }).success).toBe(true);
    expect(serviceRequestSchema.safeParse({ ...base, kind: "free_beer" }).success).toBe(false);
    expect(serviceRequestSchema.safeParse({ ...base, token: "x", kind: "waiter" }).success).toBe(false);
    expect(serviceRequestSchema.safeParse({ ...base, deviceToken: "x", kind: "waiter" }).success).toBe(false);
  });
  it("test_AS_114_maps_rpc_results", () => {
    expect(mapServiceRpcResult({ ok: true, id: "x" })).toEqual({ ok: true });
    expect(mapServiceRpcResult({ ok: false, error: "venue_disabled" })).toEqual({ ok: false, error: "venue_disabled" });
    expect(mapServiceRpcResult({ ok: false, error: "weird" })).toEqual({ ok: false, error: "unknown" });
    expect(mapServiceRpcResult(null)).toEqual({ ok: false, error: "unknown" });
  });
});
