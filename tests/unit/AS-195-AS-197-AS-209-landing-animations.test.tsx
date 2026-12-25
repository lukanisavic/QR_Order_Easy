// F212: animacija lokala (AS-195), učitavanje (AS-209; AS-196 povučen), smanjeno kretanje (AS-197), koraci na telefonu (AS-005), crteži (AS-021).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveAsync } from "../helpers/resolve-async";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

let current: Record<string, unknown> = sr;
const view = vi.hoisted(() => ({ inView: true, reduced: false }));
vi.mock("motion/react", async (original) => ({
  ...(await original<typeof import("motion/react")>()),
  useInView: () => view.inView,
  useReducedMotion: () => view.reduced,
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => (k: string) =>
    k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], current[ns]) as string,
}));

import { VenueStory } from "@/components/landing/venue-story";
import { SCENE_SWITCH_MS } from "@/components/landing/venue-stage";
import { HowItWorks } from "@/components/landing/how-it-works";
import { STEP_SWITCH_MS } from "@/components/landing/how-it-works-animation";
import { INTRO_DEADLINE_MS, INTRO_KEY, INTRO_MAX_MS, INTRO_SCRIPT, IntroAnimation } from "@/components/landing/intro-animation";
import { NARROW, WIDE, bubbleRect, overlaps, tableRect, waiterRect, walkKeyframes, type Point, type Rect } from "@/lib/landing/scene";

const venue = async () => render(await resolveAsync(await VenueStory()));
const how = async () => render(await resolveAsync(await HowItWorks()));
const css = readFileSync("src/components/landing/landing.css", "utf8");

beforeEach(() => {
  current = sr;
  view.inView = true;
  view.reduced = false;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

const stage = () => screen.getByTestId("venue-stage");
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe("AS-195 animacija lokala", () => {
  it("test_AS_195_starts_with_waving_tables_and_switches_to_everyone_ordered_by_itself", async () => {
    vi.useFakeTimers();
    await venue();
    expect(stage()).toHaveAttribute("data-scene", "before");
    expect(screen.getByRole("heading", { name: sr.Landing.venue.beforeTitle })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: sr.Landing.venue.afterTitle })).not.toBeNull();
    expect(screen.getByText(sr.Landing.venue.afterTitle).closest("[data-scene-copy]")!.className).toContain("invisible");
    tick(SCENE_SWITCH_MS);
    expect(stage()).toHaveAttribute("data-scene", "after");
    expect(screen.getByText(sr.Landing.venue.beforeTitle).closest("[data-scene-copy]")!.className).toContain("invisible");
    expect(screen.getByText(sr.Landing.venue.afterTitle).closest("[data-scene-copy]")!.className).not.toContain("invisible");
    tick(SCENE_SWITCH_MS);
    expect(stage()).toHaveAttribute("data-scene", "before");
  });

  it("test_AS_195_buttons_choose_the_state_and_stop_automatic_switching", async () => {
    vi.useFakeTimers();
    await venue();
    const before = screen.getByRole("button", { name: "Prije" });
    const after = screen.getByRole("button", { name: "Sa QR Order Easy" });
    expect(before).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(after);
    expect(stage()).toHaveAttribute("data-scene", "after");
    expect(after).toHaveAttribute("aria-pressed", "true");
    expect(before).toHaveAttribute("aria-pressed", "false");
    tick(SCENE_SWITCH_MS * 3);
    expect(stage()).toHaveAttribute("data-scene", "after");
    fireEvent.click(before);
    tick(SCENE_SWITCH_MS * 3);
    expect(stage()).toHaveAttribute("data-scene", "before");
  });

  it("test_AS_195_every_table_waves_with_a_call_before_and_shows_ordered_after_in_both_layouts", async () => {
    for (const [messages, ordered] of [[sr, "poručeno"], [en, "ordered"]] as const) {
      current = messages;
      const { container } = await venue();
      for (const layout of [WIDE, NARROW]) {
        const svg = container.querySelector(`svg[data-scene-layout="${layout.id}"]`)!;
        expect(svg.querySelectorAll("[data-table]")).toHaveLength(4);
        expect(svg.querySelectorAll("[data-table] .scene-busy .scene-wave")).toHaveLength(4);
        const texts = (s: string) => [...svg.querySelectorAll(`[data-bubble-state="${s}"] text`)].map((e) => e.textContent);
        expect(new Set(texts("before")).size).toBe(4);
        expect(texts("after")).toHaveLength(4);
        for (const t of texts("after")) expect(t).toContain(ordered);
        // jedan konobar po stanju: drugi je sakriven (scene-busy / scene-calm)
        expect(svg.querySelector('[data-waiter="before"]')!.getAttribute("class")).toBe("scene-busy");
        expect(svg.querySelector('[data-waiter="after"]')!.getAttribute("class")).toBe("scene-calm");
        // oblačići su posljednji sloj, pa ih konobar ne može pokriti
        const kids = [...svg.children];
        const lastWaiter = Math.max(...kids.map((k, i) => (k.hasAttribute("data-waiter") ? i : -1)));
        const firstBubble = kids.findIndex((k) => k.hasAttribute("data-bubble"));
        expect(firstBubble).toBeGreaterThan(lastWaiter);
        expect(kids.slice(firstBubble).every((k) => k.hasAttribute("data-bubble"))).toBe(true);
      }
      cleanup();
    }
    expect(css).toMatch(/\[data-scene="before"\] \.scene-calm,\s*\[data-scene="after"\] \.scene-busy \{\s*opacity: 0;/);
  });

  it("test_AS_195_off_screen_nothing_switches_and_animations_pause", async () => {
    vi.useFakeTimers();
    view.inView = false;
    await venue();
    tick(SCENE_SWITCH_MS * 3);
    expect(stage()).toHaveAttribute("data-scene", "before");
    expect(stage()).toHaveAttribute("data-running", "false");
    expect(css).toMatch(/\[data-running="false"\] :is\([^)]*\.scene-walk[^)]*\) \{\s*animation-play-state: paused;/);
  });

  // Uzorkuje cijelu putanju; konobar ne smije ući u stol ni pod oblačić.
  const samples = (path: readonly Point[]) =>
    path.flatMap((from, i) => {
      const to = path[(i + 1) % path.length];
      return Array.from({ length: 101 }, (_, k): Point => [from[0] + ((to[0] - from[0]) * k) / 100, from[1] + ((to[1] - from[1]) * k) / 100]);
    });

  for (const layout of [WIDE, NARROW]) {
    it(`test_AS_195_bubbles_never_cover_each_other_${layout.id}`, () => {
      const rects = layout.tables.map((t) => bubbleRect(t, layout.bubbleWidth));
      const [vx, vy, vw, vh] = layout.viewBox.split(" ").map(Number);
      rects.forEach((a, i) => {
        expect(a.x1 >= vx && a.x2 <= vx + vw && a.y1 >= vy && a.y2 <= vy + vh, `oblačić ${i} u slici`).toBe(true);
        rects.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false));
        layout.tables.forEach((t, j) => i !== j && expect(overlaps(a, tableRect(t)), `oblačić ${i} preko stola ${j}`).toBe(false));
      });
    });
    for (const state of ["before", "after"] as const) {
      it(`test_AS_195_waiter_never_walks_through_a_table_or_under_a_bubble_${layout.id}_${state}`, () => {
        const solid: Rect[] = [...layout.tables.map(tableRect), ...layout.tables.map((t) => bubbleRect(t, layout.bubbleWidth))];
        const hits = samples(layout.paths[state]).filter((p) => solid.some((r) => overlaps(waiterRect(p, layout.waiterScale), r)));
        expect(hits).toEqual([]);
      });
    }
  }

  it("test_AS_195_walk_is_rushed_before_and_calm_after", () => {
    for (const layout of [WIDE, NARROW]) {
      const speed = (s: "before" | "after") => {
        const path = layout.paths[s];
        const length = path.reduce((sum, p, i) => sum + Math.hypot(path[(i + 1) % path.length][0] - p[0], path[(i + 1) % path.length][1] - p[1]), 0);
        return length / walkKeyframes("x", path, s).seconds;
      };
      expect(speed("before")).toBeGreaterThan(speed("after") * 3);
    }
    const { css: frames } = walkKeyframes("k", WIDE.paths.after, "after");
    expect(frames).toMatch(/^@keyframes k\{0\.00%\{transform:translate\(360px,345px\)\}.*100\.00%\{transform:translate\(360px,345px\)\}\}$/);
  });

  it("test_AS_021_scene_and_intro_are_hand_drawn_svg_without_images_or_libraries", async () => {
    const a = await venue();
    const b = render(<IntroAnimation />);
    for (const c of [a.container, b.container]) {
      expect(c.querySelectorAll("svg path").length).toBeGreaterThan(3);
      expect(c.querySelector("img, image, use, foreignObject")).toBeNull();
    }
  });
});

describe("AS-005 telefon sa četiri koraka", () => {
  const shown = (c: HTMLElement) => [...c.querySelectorAll('[data-phone-screen][data-shown="true"]')].map((e) => e.getAttribute("data-phone-screen"));

  it("test_AS_005_phone_shows_scan_choose_order_staff_screens_in_turn", async () => {
    vi.useFakeTimers();
    const { container } = await how();
    const labels = [sr.Landing.mock.qrAlt, sr.Landing.mock.chooseAlt, sr.Landing.mock.orderAlt, sr.Landing.mock.receiveAlt];
    for (const [i, key] of ["scan", "choose", "order", "receive", "scan"].entries()) {
      expect(shown(container)).toEqual([key]);
      expect(screen.getByRole("img", { name: labels[i % 4] })).toBeInTheDocument();
      tick(STEP_SWITCH_MS);
    }
    // sadržaj svakog koraka
    const screenOf = (k: string) => container.querySelector(`[data-phone-screen="${k}"]`)!.textContent!;
    expect(screenOf("choose")).toContain("Cappuccino");
    expect(screenOf("order")).toContain("Ukupno");
    expect(screenOf("receive")).toContain("Aktivne porudžbine");
  });

  it("test_AS_005_phone_moves_on_after_about_two_and_a_half_seconds_with_a_shorter_fade", async () => {
    vi.useFakeTimers();
    const { container } = await how();
    tick(2300);
    expect(shown(container)).toEqual(["scan"]);
    tick(300);
    expect(shown(container)).toEqual(["choose"]);
    for (const s of container.querySelectorAll("[data-phone-screen]")) expect(s.className).toContain("duration-200");
  });

  it("test_AS_005_clicking_a_step_shows_its_screen_and_stops_switching", async () => {
    vi.useFakeTimers();
    const { container } = await how();
    const list = screen.getByTestId("how-it-works-steps");
    const button = within(list).getByRole("button", { name: "Poruči" });
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    tick(STEP_SWITCH_MS * 3);
    expect(shown(container)).toEqual(["order"]);
    expect(list.querySelectorAll("[data-step-number]")[2].className).toContain("bg-brand-orange");
  });

  it("test_AS_197_reduced_motion_nothing_switches_but_every_state_stays_selectable_and_visible", async () => {
    vi.useFakeTimers();
    view.reduced = true;
    const a = await how();
    const b = await venue();
    tick(Math.max(STEP_SWITCH_MS, SCENE_SWITCH_MS) * 4);
    expect(shown(a.container)).toEqual(["scan"]);
    expect(stage()).toHaveAttribute("data-scene", "before");
    expect(stage()).toHaveAttribute("data-running", "false");
    fireEvent.click(within(b.container).getByRole("button", { name: "Sa QR Order Easy" }));
    expect(stage()).toHaveAttribute("data-scene", "after");
    const still = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    for (const c of [".scene-wave", ".scene-walk", ".scene-step", ".phone-scan", ".intro[data-play]"]) expect(still).toContain(c);
    expect(still).toMatch(/animation: none !important/);
  });
});

// AS-196 ("samo pri prvoj posjeti") je povučen odlukom korisnika („nek logo se iscrtava uvijek“); zamjenjuje ga AS-209.
describe("AS-209 učitavanje", () => {
  const overlay = () => {
    document.body.innerHTML = `<div id="${INTRO_KEY}" class="intro"></div>`;
    return document.getElementById(INTRO_KEY)!;
  };
  const run = (now: number, reduced = false, type: NavigationTimingType = "navigate") => {
    vi.spyOn(performance, "now").mockReturnValue(now);
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([{ type } as unknown as PerformanceEntry]);
    window.matchMedia = vi.fn(() => ({ matches: reduced })) as unknown as typeof window.matchMedia;
    new Function(INTRO_SCRIPT)();
  };
  const duration = (o: HTMLElement) => parseInt(o.style.getPropertyValue("--intro-ms"), 10);
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("test_AS_209_plays_on_every_opening_and_reload_and_is_gone_within_two_seconds", () => {
    vi.useFakeTimers();
    const o = overlay();
    run(150);
    expect(o).toHaveAttribute("data-play");
    expect(duration(o)).toBe(INTRO_MAX_MS);
    expect(150 + duration(o)).toBeLessThanOrEqual(2000);
    vi.advanceTimersByTime(duration(o));
    expect(o).not.toHaveAttribute("data-play");
    for (const type of ["navigate", "reload"] as const) {
      const again = overlay();
      run(150, false, type);
      expect(again, type).toHaveAttribute("data-play");
      vi.advanceTimersByTime(duration(again));
      expect(again).not.toHaveAttribute("data-play");
    }
  });

  it("test_AS_209_visitor_with_the_old_first_visit_flag_sees_it_and_the_flag_is_removed", () => {
    localStorage.setItem("qoe-intro", "1");
    const o = overlay();
    run(150);
    expect(o).toHaveAttribute("data-play");
    expect(localStorage.getItem("qoe-intro")).toBeNull();
  });

  it("test_AS_209_return_from_browser_cache_is_not_a_new_opening", () => {
    const o = overlay();
    run(150, false, "back_forward");
    expect(o).not.toHaveAttribute("data-play");
  });

  it("test_AS_209_leaving_the_page_ends_the_layer_so_a_cache_restore_does_not_resume_it", () => {
    const o = overlay();
    run(150);
    fireEvent(window, new Event("pagehide"));
    expect(o).not.toHaveAttribute("data-play");
  });

  it("test_AS_209_blocked_storage_still_plays", () => {
    const o = overlay();
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    run(150);
    expect(o).toHaveAttribute("data-play");
  });

  it.each([500, 900, 1300])("test_AS_209_slow_arrival_%sms_shortens_the_animation_to_the_deadline", (now) => {
    const o = overlay();
    run(now);
    expect(o).toHaveAttribute("data-play");
    expect(now + duration(o)).toBeLessThanOrEqual(INTRO_DEADLINE_MS);
    expect(INTRO_DEADLINE_MS).toBeLessThanOrEqual(2000);
  });

  it("test_AS_209_too_slow_page_or_AS_197_reduced_motion_shows_no_animation", () => {
    const slow = overlay();
    run(1500);
    expect(slow).not.toHaveAttribute("data-play");
    const reduced = overlay();
    run(100, true);
    expect(reduced).not.toHaveAttribute("data-play");
  });

  it("test_AS_209_a_tap_or_key_skips_the_animation", () => {
    for (const skip of [(o: HTMLElement) => fireEvent.pointerDown(o), () => fireEvent.keyDown(window, { key: "Tab" })]) {
      const o = overlay();
      run(100);
      skip(o);
      expect(o).not.toHaveAttribute("data-play");
    }
  });

  it("test_AS_209_without_javascript_the_layer_is_hidden_and_ends_invisible", () => {
    vi.stubGlobal("window", undefined); // server
    const html = renderToStaticMarkup(<IntroAnimation />);
    vi.unstubAllGlobals();
    expect(html.match(/<div id="qoe-intro"[^>]*>/)![0]).not.toContain("data-play");
    expect(html).toContain('<script type="text/javascript">');
    expect(css).toMatch(/\n\.intro \{\s*display: none;\s*\}/);
    expect(css).toMatch(/100% \{\s*opacity: 0;\s*visibility: hidden;/);
  });

  it("test_AS_209_only_the_landing_page_uses_the_animation_never_guest_menu_or_panels", () => {
    const files = (dir: string): string[] => (statSync(dir).isDirectory() ? readdirSync(dir).flatMap((f) => files(join(dir, f))) : [dir]);
    const users = files("src")
      .filter((f) => /\.tsx?$/.test(f) && !f.endsWith("intro-animation.tsx"))
      .filter((f) => /intro-animation|landing\.css/.test(readFileSync(f, "utf8")))
      .map((f) => f.replaceAll("\\", "/"));
    expect(users).toEqual(["src/app/(marketing)/page.tsx"]);
  });
});
