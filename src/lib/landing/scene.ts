/**
 * F212 (AS-195): mjere i putanje animacije lokala. Sve je ovdje (čisti podaci), da se raspored može provjeriti testom:
 * konobar ne prolazi kroz stolove, a oblačići se međusobno ne preklapaju i konobar ne zalazi pod njih.
 * Koordinate su jedinice SVG-a; za stol je (x, y) sredina ploče stola, za konobara tačka među stopalima.
 */
export type Point = readonly [number, number];
export type Rect = { x1: number; y1: number; x2: number; y2: number };
export type SceneState = "before" | "after";

export type SceneLayout = {
  id: "wide" | "narrow";
  viewBox: string;
  tables: readonly Point[];
  bubbleWidth: number;
  bubbleFont: number;
  waiterScale: number;
  /** Zatvorena putanja: posljednja tačka se vraća na prvu. */
  paths: Record<SceneState, readonly Point[]>;
};

export const WIDE: SceneLayout = {
  id: "wide",
  viewBox: "0 30 720 610",
  tables: [[360, 170], [140, 330], [580, 330], [360, 540]],
  bubbleWidth: 150,
  bubbleFont: 16,
  waiterScale: 1,
  paths: {
    before: [
      [360, 380], [245, 380], [245, 300], [245, 214], [190, 214], [245, 214], [245, 345], [464, 345], [464, 214], [530, 214],
      [464, 214], [464, 510], [540, 515], [464, 510], [464, 420], [245, 420], [245, 510], [180, 515], [245, 510], [245, 380],
    ],
    after: [[360, 345], [464, 345], [464, 420], [360, 420], [245, 420], [245, 345]],
  },
};

export const NARROW: SceneLayout = {
  id: "narrow",
  viewBox: "0 30 390 520",
  tables: [[92, 150], [298, 150], [92, 450], [298, 450]],
  bubbleWidth: 148,
  bubbleFont: 15.5,
  waiterScale: 0.85,
  paths: {
    before: [[190, 318], [190, 140], [190, 318], [50, 318], [190, 318], [190, 490], [190, 318], [340, 318]],
    after: [[190, 318], [320, 318], [190, 318], [190, 200], [190, 318], [60, 318]],
  },
};

/** Prostor koji zauzima stol sa gostima i podignutom rukom. */
export const tableRect = ([x, y]: Point): Rect => ({ x1: x - 70, x2: x + 70, y1: y - 66, y2: y + 58 });

/** Oblačić iznad stola. */
export const bubbleRect = ([x, y]: Point, width: number): Rect => ({ x1: x - width / 2, x2: x + width / 2, y1: y - 108, y2: y - 74 });

/** Prostor koji zauzima konobar (s poslužavnikom) kad su mu stopala u tački. */
export const waiterRect = ([x, y]: Point, scale: number): Rect => ({
  x1: x - 28 * scale,
  x2: x + 40 * scale,
  y1: y - 104 * scale,
  y2: y + 5 * scale,
});

export const overlaps = (a: Rect, b: Rect) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

/** Brzina hoda (jedinica u sekundi) i zastoj na krajevima: u gužvi trči, poslije hoda mirno. */
const PACE: Record<SceneState, { speed: number; pause: number }> = {
  before: { speed: 250, pause: 0.25 },
  after: { speed: 55, pause: 1.2 },
};

/** CSS animacija hoda po putanji; zastaje tamo gdje se okreće nazad (kod stola). */
export function walkKeyframes(name: string, path: readonly Point[], state: SceneState): { css: string; seconds: number } {
  const { speed, pause } = PACE[state];
  const n = path.length;
  const stops: { at: number; p: Point }[] = [{ at: 0, p: path[0] }];
  let time = 0;
  for (let i = 1; i <= n; i++) {
    const from = path[i - 1];
    const to = path[i % n];
    time += Math.hypot(to[0] - from[0], to[1] - from[1]) / speed;
    stops.push({ at: time, p: to });
    const next = path[(i + 1) % n];
    if (next[0] === from[0] && next[1] === from[1]) {
      time += pause;
      stops.push({ at: time, p: to });
    }
  }
  const frames = stops.map((s) => `${((s.at / time) * 100).toFixed(2)}%{transform:translate(${s.p[0]}px,${s.p[1]}px)}`).join("");
  return { css: `@keyframes ${name}{${frames}}`, seconds: Math.round(time * 10) / 10 };
}
