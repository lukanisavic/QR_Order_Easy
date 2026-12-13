import { afterEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const { captureException } = vi.hoisted(() => ({ captureException: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException }));

import GlobalError from "@/app/global-error";

afterEach(() => captureException.mockClear());

describe("AS-167 global-error šalje greške u Sentry", () => {
  it("test_AS_167_global_error_captures_exception_and_shows_message", () => {
    const err = new Error("boom");
    render(<GlobalError error={err} />, { container: document.documentElement });
    expect(captureException).toHaveBeenCalledWith(err);
    expect(screen.getByText("Došlo je do greške")).toBeTruthy();
  });

  it("test_AS_167_global_error_retry_button_calls_reset", () => {
    const reset = vi.fn();
    render(<GlobalError error={new Error("x")} reset={reset} />, { container: document.documentElement });
    fireEvent.click(screen.getByRole("button", { name: "Pokušaj ponovo" }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("test_AS_167_global_error_retry_without_reset_does_not_throw", () => {
    render(<GlobalError error={new Error("x")} />, { container: document.documentElement });
    expect(() => fireEvent.click(screen.getByRole("button", { name: "Pokušaj ponovo" }))).not.toThrow();
  });
});
