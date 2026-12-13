import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const { captureException } = vi.hoisted(() => ({ captureException: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException }));

import GlobalError from "@/app/global-error";

describe("AS-167 global-error šalje greške u Sentry", () => {
  it("test_AS_167_global_error_captures_exception_and_shows_message", () => {
    const err = new Error("boom");
    render(<GlobalError error={err} />, { container: document.documentElement });
    expect(captureException).toHaveBeenCalledWith(err);
    expect(screen.getByText("Došlo je do greške")).toBeTruthy();
  });
});
