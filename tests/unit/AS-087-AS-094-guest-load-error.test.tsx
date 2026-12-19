/**
 * F153: greška baze nije „QR kod nije pronađen“.
 * AS-087: Ispravan kod prikazuje meni; kod RPC greške ne smije lažno pokazati „nije pronađen“.
 * AS-094: Nepostojeći token (null rezultat) i dalje daje „nije pronađen“.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { resolveRpcResult } from "@/lib/guest/resolve";
import { GuestLoadError } from "@/components/guest/load-error";
import { gt } from "@/lib/guest/t";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

describe("guest load error", () => {
  it("test_AS_087_rpc_error_is_load_error_not_not_found_and_reported", () => {
    const report = vi.fn();
    const err = { message: "db down" };
    const state = resolveRpcResult({ data: null, error: err }, report);
    expect(state).toEqual({ kind: "error" });
    expect(report).toHaveBeenCalledWith(err);
  });

  it("test_AS_094_missing_token_still_not_found", () => {
    const report = vi.fn();
    expect(resolveRpcResult({ data: null, error: null }, report)).toEqual({ kind: "not_found" });
    expect(report).not.toHaveBeenCalled();
  });

  it("test_AS_087_valid_result_still_menu", () => {
    const data = { table_is_active: true, venue_status: "active", venue_name: "X" };
    expect(resolveRpcResult({ data, error: null }, vi.fn()).kind).toBe("menu");
  });

  it("test_AS_087_error_screen_shows_load_error_text_and_retry_refreshes", () => {
    render(<GuestLoadError />);
    expect(screen.getByText(gt("loadError"))).toBeInTheDocument();
    expect(screen.queryByText(gt("notFoundTitle"))).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: gt("retry") }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
