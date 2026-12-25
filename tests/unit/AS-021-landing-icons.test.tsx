import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react";
import * as IconModule from "@/components/landing/icons";
import { LANDING_ICONS } from "@/components/landing/icons";
import { Logo } from "@/components/brand/logo";

function files(dir: string): string[] {
  if (statSync(dir).isFile()) return [dir];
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

  it("test_AS_021_every_exported_icon_component_renders_inline_svg_with_theme_color", () => {
    // Sve što modul izvozi kao komponentu (ne samo mapa LANDING_ICONS): nijedna ne smije povući spoljnu sliku/biblioteku.
    const comps = Object.entries(IconModule).filter(([, v]) => typeof v === "function") as Array<[string, React.ComponentType]>;
    expect(comps.length).toBeGreaterThanOrEqual(Object.keys(LANDING_ICONS).length);
    for (const [exportName, Icon] of comps) {
      const { container, unmount } = render(<Icon />);
      const svg = container.querySelector("svg");
      expect(svg, exportName).not.toBeNull();
      expect(svg!.getAttribute("stroke"), exportName).toBe("currentColor");
      expect(svg!.querySelector("image, foreignObject, use, script"), exportName).toBeNull();
      expect(svg!.getAttribute("data-landing-icon"), exportName).toBeTruthy();
      unmount();
    }
  });

  it("test_AS_021_landing_code_imports_no_icon_library", () => {
    const LIBS = "lucide-react|react-icons|@heroicons|@radix-ui/react-icons|@tabler|phosphor|simple-icons|@iconify|@fortawesome|react-feather|@mui/icons-material";
    // obuhvata: import ... from "x", import "x", export ... from "x", require("x"), import("x") i podputanje (x/foo)
    const banned = new RegExp(`(?:from\\s*|import\\s*\\(?\\s*|require\\s*\\(\\s*)["'\`](?:${LIBS})[^"'\`]*["'\`]`);
    const targets = ["src/components/landing", "src/components/brand", "src/app/(marketing)", "src/components/locale-switcher.tsx"];
    const scanned = targets.flatMap((t) => files(t)).filter((f) => /\.(tsx?|jsx?|mjs)$/.test(f));
    expect(scanned.length).toBeGreaterThan(10);
    for (const f of scanned) expect(readFileSync(f, "utf8"), f).not.toMatch(banned);
    // sam detektor mora hvatati sve oblike
    for (const bad of [
      `import { A } from "lucide-react";`, `import A from 'lucide-react/dist/esm/icons/x';`, `import "react-feather";`,
      `export { X } from "@mui/icons-material/Home";`, `const m = require("@fortawesome/free-solid-svg-icons");`,
      "const m = await import(`simple-icons`);", `const i = await import("@iconify/react");`, `import { X } from "@tabler/icons-react";`,
    ]) expect(bad).toMatch(banned);
    expect(`import { X } from "@/components/landing/icons";`).not.toMatch(banned);
  });
});

describe("AS-021 logo", () => {
  it("test_AS_021_logo_is_hand_drawn_inline_svg_not_an_image_or_library_icon", () => {
    const { container } = render(<Logo />);
    const svg = container.querySelector("svg")!;
    expect(svg.querySelectorAll("path,circle,rect").length).toBeGreaterThan(5);
    expect(container.querySelector("img, image, use, foreignObject")).toBeNull();
  });
});
