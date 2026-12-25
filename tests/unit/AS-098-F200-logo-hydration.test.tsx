// F200 (M9 scrutiny FU-7): logo koji je pukao prije hydration-a (onError se više neće javiti) ne ostaje kao prekinuta ikona.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LogoImage } from "@/components/guest/logo-image";

const image = (complete: boolean, naturalWidth: number) => {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(complete);
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(naturalWidth);
  render(<LogoImage src="https://example.invalid/logo.png" alt="Kafić" />);
  return screen.queryByTestId("venue-logo");
};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("F200 logo na mount-u", () => {
  it("test_AS_098_already_failed_logo_is_removed_on_mount_without_an_error_event", () => {
    expect(image(true, 0)).toBeNull();
  });
  it("test_AS_098_loaded_logo_stays", () => {
    expect(image(true, 120)).not.toBeNull();
  });
  it("test_AS_098_still_loading_logo_stays", () => {
    expect(image(false, 0)).not.toBeNull();
  });
});
