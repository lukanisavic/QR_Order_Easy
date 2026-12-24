import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor, act } from "@testing-library/react";

const create = vi.fn();
vi.mock("@/app/m/[token]/actions", () => ({ createServiceRequestAction: (i: unknown) => create(i) }));
import { ServiceButtons } from "@/components/guest/service-buttons";
import { mapServiceRpcResult } from "@/lib/guest/service";
import { serviceRequestSchema } from "@/lib/guest/service-schema";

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
    // F163: drugi klik tek kad je tranzicija prvog završena (inače je dugme još onemogućeno i klik se gubi)
    await waitFor(() => expect(screen.getByTestId("call-waiter")).toBeEnabled());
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

describe("F093 ograničenje ponavljanja (UI)", () => {
  afterEach(() => vi.useRealTimers());

  it("test_AS_172_waiter_button_disabled_with_countdown_after_call_then_re_enabled_after_a_minute", async () => {
    // potpuno lažni sat (bez shouldAdvanceTime): vrijeme se pomjera samo ručno, pa nema zavisnosti od brzine mašine
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-01-01T12:00:00Z"));
    create.mockResolvedValue({ ok: true });
    render(<ServiceButtons token={TOKEN} />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("call-waiter"));
      for (let i = 0; i < 10; i++) await Promise.resolve();
    });
    expect(screen.getByTestId("call-waiter")).toBeDisabled();
    expect(screen.getByTestId("call-waiter")).toHaveTextContent(/Konobar je pozvan ✓ \(1:00\)/);
    await act(async () => { vi.advanceTimersByTime(30_000); });
    expect(screen.getByTestId("call-waiter")).toHaveTextContent("(0:30)");
    expect(screen.getByTestId("call-waiter")).toBeDisabled();
    await act(async () => { vi.advanceTimersByTime(31_000); });
    expect(screen.getByTestId("call-waiter")).toBeEnabled();
    expect(screen.getByTestId("call-waiter")).toHaveTextContent("Pozovi konobara");
  });

  it("test_AS_173_both_pay_buttons_disabled_with_countdown_after_any_payment_request", async () => {
    create.mockResolvedValue({ ok: true });
    render(<ServiceButtons token={TOKEN} />);
    fireEvent.click(screen.getByTestId("want-to-pay"));
    fireEvent.click(screen.getByTestId("pay-card"));
    await waitFor(() => expect(screen.getByTestId("service-confirmation")).toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId("want-to-pay")).toBeEnabled());
    fireEvent.click(screen.getByTestId("want-to-pay"));
    expect(screen.getByTestId("pay-card")).toBeDisabled();
    expect(screen.getByTestId("pay-card")).toHaveTextContent(/Poslato ✓ \(\d:\d\d\)/);
    expect(screen.getByTestId("pay-cash")).toBeDisabled();
    // F152: keš nije poslat, pa se ne označava kao „Poslato“
    expect(screen.getByTestId("pay-cash")).toHaveTextContent(/Već poslat zahtjev \(\d:\d\d\)/);
    expect(screen.getByTestId("pay-cash")).not.toHaveTextContent("Poslato");
    fireEvent.click(screen.getByTestId("pay-cash"));
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("test_AS_172_server_cooldown_response_disables_button_with_server_remaining_time_no_error", async () => {
    create.mockResolvedValue({ ok: false, error: "cooldown", retryAfter: 42 });
    render(<ServiceButtons token={TOKEN} />);
    fireEvent.click(screen.getByTestId("call-waiter"));
    await waitFor(() => expect(screen.getByTestId("call-waiter")).toBeDisabled());
    expect(screen.getByTestId("call-waiter")).toHaveTextContent("(0:42)");
    expect(screen.queryByTestId("service-error")).toBeNull();
  });

  it("test_AS_172_cooldown_survives_remount_same_table", async () => {
    create.mockResolvedValue({ ok: true });
    const first = render(<ServiceButtons token={TOKEN} />);
    fireEvent.click(screen.getByTestId("call-waiter"));
    await waitFor(() => expect(screen.getByTestId("call-waiter")).toBeDisabled());
    first.unmount();
    render(<ServiceButtons token={TOKEN} />);
    await waitFor(() => expect(screen.getByTestId("call-waiter")).toBeDisabled());
    cleanup();
    render(<ServiceButtons token={"u".repeat(22)} />);
    expect(screen.getByTestId("call-waiter")).toBeEnabled();
  });

  it("test_AS_172_logic_cooldown_mapping_and_countdown_format", async () => {
    const { cooldownRemaining, formatCountdown } = await import("@/lib/guest/service");
    expect(mapServiceRpcResult({ ok: false, error: "cooldown", retry_after: 17 })).toEqual({ ok: false, error: "cooldown", retryAfter: 17 });
    expect(mapServiceRpcResult({ ok: false, error: "cooldown", retry_after: 9999 })).toEqual({ ok: false, error: "cooldown", retryAfter: 60 });
    expect(mapServiceRpcResult({ ok: false, error: "cooldown" })).toEqual({ ok: false, error: "cooldown", retryAfter: 60 });
    expect(cooldownRemaining(undefined, 1000)).toBe(0);
    expect(cooldownRemaining(1000 + 59_001, 1000)).toBe(60);
    expect(cooldownRemaining(500, 1000)).toBe(0);
    expect(formatCountdown(45)).toBe("0:45");
    expect(formatCountdown(60)).toBe("1:00");
  });
});

describe("F152 tačne poruke", () => {
  it("test_AS_173_pay_cash_cooldown_says_request_already_sent_and_does_not_mark_cash_as_sent", async () => {
    create.mockResolvedValue({ ok: false, error: "cooldown", retryAfter: 42 });
    render(<ServiceButtons token={TOKEN} />);
    fireEvent.click(screen.getByTestId("want-to-pay"));
    fireEvent.click(screen.getByTestId("pay-cash"));
    await waitFor(() => expect(screen.getByTestId("service-confirmation")).toBeInTheDocument());
    const msg = screen.getByTestId("service-confirmation");
    expect(msg).toHaveTextContent("već poslat");
    expect(msg).toHaveTextContent("0:42");
    expect(msg).not.toHaveTextContent("Zahtjev za plaćanje je poslat ✓");
    await waitFor(() => expect(screen.getByTestId("want-to-pay")).toBeEnabled());
    fireEvent.click(screen.getByTestId("want-to-pay"));
    expect(screen.getByTestId("pay-cash")).not.toHaveTextContent("Poslato");
    expect(screen.getByTestId("pay-card")).not.toHaveTextContent("Poslato");
    expect(screen.getByTestId("pay-cash")).toBeDisabled();
    expect(screen.queryByTestId("service-error")).toBeNull();
  });

  it("test_AS_173_card_and_cash_at_once_only_card_counts_as_sent_cash_gets_cooldown_message", async () => {
    create.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, error: "cooldown", retryAfter: 59 });
    render(<ServiceButtons token={TOKEN} />);
    fireEvent.click(screen.getByTestId("want-to-pay"));
    fireEvent.click(screen.getByTestId("pay-card"));
    fireEvent.click(screen.getByTestId("pay-cash"));
    await waitFor(() => expect(create).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId("service-confirmation")).toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId("want-to-pay")).toBeEnabled());
    fireEvent.click(screen.getByTestId("want-to-pay"));
    expect(screen.getByTestId("pay-card")).toHaveTextContent("Poslato ✓");
    expect(screen.getByTestId("pay-cash")).not.toHaveTextContent("Poslato");
    expect(screen.getByTestId("pay-cash")).toBeDisabled();
  });

  it("test_AS_115_old_confirmation_is_cleared_on_each_send", async () => {
    let release!: (v: unknown) => void;
    create.mockResolvedValueOnce({ ok: true }).mockReturnValueOnce(new Promise((r) => { release = r; }));
    render(<ServiceButtons token={TOKEN} />);
    fireEvent.click(screen.getByTestId("want-to-pay"));
    fireEvent.click(screen.getByTestId("pay-card"));
    await waitFor(() => expect(screen.getByTestId("service-confirmation")).toHaveTextContent("poslat ✓"));
    await waitFor(() => expect(screen.getByTestId("call-waiter")).toBeEnabled());
    fireEvent.click(screen.getByTestId("call-waiter"));
    await waitFor(() => expect(screen.queryByTestId("service-confirmation")).toBeNull());
    release({ ok: true });
    await waitFor(() => expect(screen.getByTestId("service-confirmation")).toHaveTextContent("Konobar je pozvan"));
  });

  it("test_AS_113_device_token_is_stable_in_memory_when_storage_is_blocked", async () => {
    const { getDeviceToken } = await import("@/lib/guest/order");
    const spyGet = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    const spySet = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    try {
      const a = getDeviceToken();
      expect(a.length).toBeGreaterThanOrEqual(8);
      expect(getDeviceToken()).toBe(a);
    } finally {
      spyGet.mockRestore();
      spySet.mockRestore();
    }
  });
});

describe("F160 tačna oznaka i kraj odbrojavanja", () => {
  afterEach(() => vi.useRealTimers());
  const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

  it("test_AS_173_stale_card_label_cleared_when_cash_retry_gets_cooldown_after_a_minute", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-01-01T12:00:00Z"));
    create.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, error: "cooldown", retryAfter: 50 });
    render(<ServiceButtons token={TOKEN} />);
    await act(async () => { fireEvent.click(screen.getByTestId("want-to-pay")); });
    await act(async () => { fireEvent.click(screen.getByTestId("pay-card")); await flush(); });
    await act(async () => { vi.advanceTimersByTime(61_000); });
    await act(async () => { fireEvent.click(screen.getByTestId("want-to-pay")); });
    expect(screen.getByTestId("pay-cash")).toBeEnabled();
    await act(async () => { fireEvent.click(screen.getByTestId("pay-cash")); await flush(); });
    await act(async () => { fireEvent.click(screen.getByTestId("want-to-pay")); });
    expect(screen.getByTestId("pay-card")).toBeDisabled();
    expect(screen.getByTestId("pay-card")).not.toHaveTextContent("Poslato");
    expect(screen.getByTestId("pay-card")).toHaveTextContent(/Već poslat zahtjev/);
    expect(screen.getByTestId("pay-cash")).toHaveTextContent(/Već poslat zahtjev/);
    expect(window.localStorage.getItem(`qr-svc-paykind:${TOKEN}`)).toBeNull();
  });

  it("test_AS_173_confirmation_removed_and_both_pay_buttons_unlock_after_a_minute", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-01-01T12:00:00Z"));
    create.mockResolvedValue({ ok: true });
    render(<ServiceButtons token={TOKEN} />);
    await act(async () => { fireEvent.click(screen.getByTestId("want-to-pay")); });
    await act(async () => { fireEvent.click(screen.getByTestId("pay-cash")); await flush(); });
    expect(screen.getByTestId("service-confirmation")).toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(61_000); });
    expect(screen.queryByTestId("service-confirmation")).toBeNull();
    await act(async () => { fireEvent.click(screen.getByTestId("want-to-pay")); });
    expect(screen.getByTestId("pay-card")).toBeEnabled();
    expect(screen.getByTestId("pay-cash")).toBeEnabled();
  });

  it("test_AS_172_waiter_confirmation_removed_when_countdown_ends", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-01-01T12:00:00Z"));
    create.mockResolvedValue({ ok: true });
    render(<ServiceButtons token={TOKEN} />);
    await act(async () => { fireEvent.click(screen.getByTestId("call-waiter")); await flush(); });
    expect(screen.getByTestId("service-confirmation")).toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(61_000); });
    expect(screen.queryByTestId("service-confirmation")).toBeNull();
    expect(screen.getByTestId("call-waiter")).toBeEnabled();
  });

  it("test_AS_172_clock_jumping_back_never_leaves_waiter_locked_longer_than_a_minute", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-01-01T12:00:00Z"));
    create.mockResolvedValue({ ok: true });
    render(<ServiceButtons token={TOKEN} />);
    await act(async () => { fireEvent.click(screen.getByTestId("call-waiter")); await flush(); });
    await act(async () => { vi.setSystemTime(new Date("2030-01-01T10:00:00Z")); vi.advanceTimersByTime(1_000); });
    expect(screen.getByTestId("call-waiter")).toHaveTextContent(/\(1:00\)|\(0:59\)/);
    await act(async () => { vi.advanceTimersByTime(62_000); });
    expect(screen.getByTestId("call-waiter")).toBeEnabled();
  });

  it("test_AS_173_stored_end_far_in_the_future_is_capped_to_a_minute_on_load", async () => {
    window.localStorage.setItem(`qr-svc-cd:${TOKEN}:pay_card`, String(Date.now() + 3_600_000));
    render(<ServiceButtons token={TOKEN} />);
    await waitFor(() => expect(screen.getByTestId("call-waiter")).toBeEnabled());
    fireEvent.click(screen.getByTestId("want-to-pay"));
    await waitFor(() => expect(screen.getByTestId("pay-card")).toHaveTextContent(/\(1:00\)/));
  });
});
