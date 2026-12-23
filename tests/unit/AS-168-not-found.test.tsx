import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => (sr.NotFound as Record<string, string>)[key],
}));

describe("AS-168 stranica 404", () => {
  it("test_AS_168_not_found_page_is_translated_with_home_link", async () => {
    const { default: NotFound } = await import("@/app/not-found");
    render(await NotFound());
    expect(screen.getByRole("heading", { name: sr.NotFound.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: sr.NotFound.home })).toHaveAttribute("href", "/");
  });
  it("test_AS_168_not_found_has_serbian_and_english_texts", () => {
    expect(Object.keys(en.NotFound).sort()).toEqual(Object.keys(sr.NotFound).sort());
    expect(en.NotFound.title).not.toBe(sr.NotFound.title);
  });
});
