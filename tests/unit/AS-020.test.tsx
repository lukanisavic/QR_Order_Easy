// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const css = readFileSync(path.resolve(__dirname, "../../src/app/globals.css"), "utf8");

function block(selector: RegExp) {
  const m = css.match(selector);
  expect(m, `CSS block ${selector} must exist`).not.toBeNull();
  return m![1];
}

// AS-020 (tamna tema) je povučen odlukom korisnika: početnu pokriva AS-191, panele i pomoćne stranice AS-207 (F220).
// Ovdje ostaju svijetla tema menija gosta i osnovne komponente.
describe("AS-020 withdrawn: light themes everywhere", () => {
  it("test_AS_207_static_check_there_is_no_dark_theme_left", () => {
    expect(css).not.toContain("theme-dark");
    expect(css).not.toMatch(/--background:\s*#0b0b0f/i);
    expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*light/);
  });

  it("test_AS_020_static_check_guest_theme_is_light", () => {
    const guest = block(/\.theme-guest\s*\{([^}]*)\}/);
    expect(guest).toMatch(/--background:\s*#f3f1ea/i); // F210: bež pozadina menija (odobren dizajn)
  });

  it("test_AS_020_default_button_uses_primary_color_classes", () => {
    render(<Button>Klik</Button>);
    const cls = screen.getByRole("button", { name: "Klik" }).className;
    expect(cls).toContain("bg-primary");
    expect(cls).toContain("text-primary-foreground");
  });

  it("test_AS_020_components_render", () => {
    render(
      <Card>
        <CardContent>
          <Input placeholder="ime" />
          <Badge>b</Badge>
        </CardContent>
      </Card>,
    );
    expect(screen.getByPlaceholderText("ime")).toBeTruthy();
  });

  it("test_AS_207_app_body_has_the_light_theme_from_the_first_paint", () => {
    const layout = readFileSync(path.resolve(__dirname, "../../src/app/layout.tsx"), "utf8");
    expect(layout).toMatch(/<body className="theme-brand /);
    expect(layout).not.toContain("theme-dark");
  });
});

describe("AS-207 theme CSS guards (STATIC checks of CSS source text; behaviour is covered by the component tests)", () => {
  it("test_AS_207_static_check_dark_variant_follows_only_a_class_never_the_system_setting", () => {
    const m = css.match(/@custom-variant dark \((.*)\);/);
    expect(m![1]).toBe("&:where(.dark, .dark *)");
  });

  it("test_AS_207_toaster_is_light", async () => {
    const { Toaster } = await import("@/components/ui/sonner");
    const el = Toaster({}) as { props: { theme: string } };
    expect(el.props.theme).toBe("light");
  });
});
