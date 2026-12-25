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

// AS-020 (tamna početna) je povučen odlukom korisnika; zamjenjuje ga AS-191 (AS-191-AS-193-landing.test.tsx).
// Ove provjere ostaju dok paneli i meni gosta ne pređu na svijetle teme (F216–F220).
describe("AS-020 dark theme of panels and light guest theme (until they are switched)", () => {
  it("test_AS_020_static_check_dark_theme_has_dark_background_and_orange_primary", () => {
    const dark = block(/:root,\s*\.theme-dark\s*\{([^}]*)\}/);
    expect(dark).toMatch(/--background:\s*#0b0b0f/i);
    expect(dark).toMatch(/--primary:\s*#f97316/i);
    expect(dark).toMatch(/--primary-foreground:\s*#1a0f05/i); // dark text on orange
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

  it("test_AS_020_static_check_app_body_keeps_dark_theme_class_for_panels", () => {
    const layout = readFileSync(path.resolve(__dirname, "../../src/app/layout.tsx"), "utf8");
    expect(layout).toContain("theme-dark");
  });
});

describe("AS-020 theme CSS guards (STATIC checks of CSS source text; behaviour is covered by the component tests)", () => {
  it("test_AS_020_static_check_dark_variant_excludes_guest_areas", () => {
    const m = css.match(/@custom-variant dark \((.*)\);/);
    expect(m).not.toBeNull();
    expect(m![1]).toContain(".theme-guest");
    expect(m![1]).toContain(":not(");
  });

  it("test_AS_020_toaster_is_forced_dark", async () => {
    const { Toaster } = await import("@/components/ui/sonner");
    const el = Toaster({}) as { props: { theme: string } };
    expect(el.props.theme).toBe("dark");
  });
});
