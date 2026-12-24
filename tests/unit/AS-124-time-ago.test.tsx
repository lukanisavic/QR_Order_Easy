import { act, cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import sr from "../../messages/sr.json";
import { timeAgo } from "@/lib/staff/time-ago";
import { TimeAgo, useNow } from "@/components/staff/time-ago";

const T0 = Date.parse("2026-12-20T10:00:00Z");
const MIN = 60_000;

function List({ times }: { times: string[] }) {
  const now = useNow();
  return (
    <>
      {times.map((c, i) => (
        <TimeAgo key={i} createdAt={c} now={now} />
      ))}
    </>
  );
}
const wrap = (locale: "sr" | "en", ui: React.ReactNode) => (
  <NextIntlClientProvider locale={locale} messages={locale === "sr" ? sr : en}>
    {ui}
  </NextIntlClientProvider>
);

describe("AS-124 čista logika", () => {
  it("test_AS_124_buckets_now_minutes_hours", () => {
    const c = "2026-12-20T10:00:00Z";
    expect(timeAgo(c, T0 + 20_000)).toEqual({ unit: "now" });
    expect(timeAgo(c, T0 + MIN)).toEqual({ unit: "minutes", count: 1 });
    expect(timeAgo(c, T0 + 59 * MIN)).toEqual({ unit: "minutes", count: 59 });
    expect(timeAgo(c, T0 + 60 * MIN)).toEqual({ unit: "hours", count: 1 });
    expect(timeAgo(c, T0 + 150 * MIN)).toEqual({ unit: "hours", count: 2 });
  });
  it("test_AS_124_never_negative_when_device_clock_is_behind", () => {
    expect(timeAgo("2026-12-20T10:05:00Z", T0)).toEqual({ unit: "now" });
    expect(timeAgo("nije-datum", T0)).toEqual({ unit: "now" });
  });
});

describe("AS-124 prikaz i osvježavanje bez reloada", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0 + 2 * MIN);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("test_AS_124_updates_every_15s_without_reload_sr_plural", () => {
    render(wrap("sr", <List times={["2026-12-20T10:00:00Z", "2026-12-20T10:01:00Z"]} />));
    const el = () => screen.getAllByTestId("order-time-ago").map((e) => e.textContent);
    expect(el()).toEqual(["prije 2 minuta", "prije 1 minut"]);
    act(() => void vi.advanceTimersByTime(30_000));
    expect(el()).toEqual(["prije 2 minuta", "prije 1 minut"]);
    act(() => void vi.advanceTimersByTime(30_000));
    expect(el()).toEqual(["prije 3 minuta", "prije 2 minuta"]);
  });

  it("test_AS_124_label_lags_minute_boundary_by_at_most_15s", () => {
    vi.setSystemTime(T0 + 2 * MIN + 50_000);
    render(wrap("sr", <List times={["2026-12-20T10:00:00Z"]} />));
    expect(screen.getByTestId("order-time-ago").textContent).toBe("prije 2 minuta");
    act(() => void vi.advanceTimersByTime(15_000)); // 3 min i 5 s: granica minute je prešla prije najviše 15 s
    expect(screen.getByTestId("order-time-ago").textContent).toBe("prije 3 minuta");
  });

  it("test_AS_124_english_text_and_hour", () => {
    vi.setSystemTime(T0 + 61 * MIN);
    render(wrap("en", <List times={["2026-12-20T10:00:00Z", "2026-12-20T10:59:30Z"]} />));
    expect(screen.getAllByTestId("order-time-ago").map((e) => e.textContent)).toEqual(["1 hour ago", "1 minute ago"]);
  });

  it("test_AS_124_sr_hour_and_just_now", () => {
    vi.setSystemTime(T0 + 61 * MIN);
    render(wrap("sr", <List times={["2026-12-20T10:00:00Z", "2026-12-20T11:00:00Z"]} />));
    expect(screen.getAllByTestId("order-time-ago").map((e) => e.textContent)).toEqual(["prije sat vremena", "prije 1 minut"]);
  });

  it("test_AS_124_refreshes_immediately_when_tab_returns_visible", () => {
    render(wrap("sr", <List times={["2026-12-20T10:00:00Z"]} />));
    expect(screen.getByTestId("order-time-ago").textContent).toBe("prije 2 minuta");
    vi.setSystemTime(T0 + 10 * MIN); // sat skoči dok je tab u pozadini (timeri ne teku)
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(screen.getByTestId("order-time-ago").textContent).toBe("prije 10 minuta");
  });

  it("test_AS_124_clock_behind_shows_just_now_not_negative", () => {
    render(wrap("sr", <List times={["2026-12-20T10:30:00Z"]} />));
    expect(screen.getByTestId("order-time-ago").textContent).toBe("upravo sada");
  });
});
