import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => (sr.NotFound as Record<string, string>)[key],
}));

afterEach(() => vi.unstubAllEnvs());

describe("AS-167 razvojne rute nisu dostupne u produkciji", () => {
  it("test_AS_167_dev_sentry_test_page_is_404_in_production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { default: Page } = await import("@/app/dev/sentry-test/page");
    await expect(Page()).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });
  it("test_AS_167_dev_tema_page_is_404_in_production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { default: Page } = await import("@/app/dev/tema/page");
    expect(() => Page()).toThrow(expect.objectContaining({ digest: expect.stringContaining("404") }));
  });
  it("test_AS_167_dev_sentry_test_page_throws_in_development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const { default: Page } = await import("@/app/dev/sentry-test/page");
    await expect(Page()).rejects.toThrow("Sentry probna greška");
  });
});
