import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "inter-var" }),
  Geist_Mono: () => ({ variable: "mono-var" }),
}));
vi.mock("@/app/globals.css", () => ({}));

import Home from "@/app/page";
import RootLayout, { metadata } from "@/app/layout";

describe("AS-165 app shell is covered by tests", () => {
  it("test_AS_165_home_page_renders_heading_and_button", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("QR Order Easy");
    expect(screen.getByRole("button", { name: "Saznaj više" })).toBeInTheDocument();
  });

  it("test_AS_165_layout_sets_serbian_lang_dark_theme_and_children", () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>dijete</p>
      </RootLayout>,
    );
    expect(html).toContain('lang="sr"');
    expect(html).toContain("theme-dark");
    expect(html).toContain("inter-var");
    expect(html).toContain("<p>dijete</p>");
    expect(metadata.title).toBe("QR Order Easy");
  });
});
