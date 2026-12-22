import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react";
import { LANDING_ICONS } from "@/components/landing/icons";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe("landing icons", () => {
  it("test_AS_021_all_icons_are_inline_custom_svg_using_theme_color", () => {
    const names = Object.keys(LANDING_ICONS);
    expect(names).toEqual(["qr", "cart", "bell", "clock", "chart", "staff", "menu"]);
    for (const [name, Icon] of Object.entries(LANDING_ICONS)) {
      const { container } = render(<Icon />);
      const svg = container.querySelector("svg");
      expect(svg?.getAttribute("data-landing-icon")).toBe(name);
      expect(svg?.getAttribute("stroke")).toBe("currentColor");
      expect(svg?.querySelectorAll("path,circle,rect").length).toBeGreaterThan(0);
    }
  });

  it("test_AS_021_landing_code_imports_no_icon_library", () => {
    const banned = /from\s+["'](lucide-react|react-icons[^"']*|@heroicons[^"']*|@radix-ui\/react-icons|@tabler[^"']*|phosphor[^"']*)["']/;
    for (const f of files("src/components/landing")) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(banned);
    }
  });
});
