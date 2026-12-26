// F224 (AS-167): kod stola ne smije otići u Sentry ni kao ime fajla u okviru steka (greška iz inline skripte menija).
import { describe, expect, it } from "vitest";
import { beforeSend } from "@/lib/sentry";

const CODE = "AbC123xyz987QwErTy4567";

const send = (path: string) => {
  const event = beforeSend({
    exception: { values: [{ value: "boom", stacktrace: { frames: [{ filename: path, abs_path: path, function: "f", lineno: 3, colno: 7 }] } }] },
    threads: { values: [{ stacktrace: { frames: [{ filename: path, abs_path: path }] } }] },
  });
  return { event: event!, text: JSON.stringify(event) };
};

describe("AS-167 kod stola u okvirima steka", () => {
  it.each([
    `app:///kafic-sank/${CODE}`,
    `https://qr.example.rs/kafic-sank/${CODE}`,
    `https://qr.example.rs/%C4%8Caffe/${CODE}?a=1`,
    `app:///m/${CODE}`,
    `/m/${CODE}?a=1`,
    `app:///kafic-sank/${CODE}#x.js`,
    `app:///kafic-sank/${CODE}?next=/a.js`,
  ])("test_AS_167_filename_and_abs_path_hide_the_table_code %s", (path) => {
    const { event, text } = send(path);
    expect(text).not.toContain(CODE);
    expect(text).toContain("[token]");
    const frame = event.exception.values[0].stacktrace.frames[0];
    expect(frame).toMatchObject({ function: "f", lineno: 3, colno: 7 });
  });

  it.each([
    "app:///_next/static/chunks/AbC123xyz987QwErTy4567.js",
    "https://qr.example.rs/_next/static/chunks/app/m/%5Btoken%5D/page-1a2b.js?dpl=dpl_1",
    "/var/task/.next/server/app/m/[token]/page.js",
    "/var/task/node_modules/m/index.mjs",
    "webpack-internal:///(app-pages-browser)/./src/components/m/cart.tsx",
    "node:internal/process/task_queues",
    "<anonymous>",
  ])("test_AS_167_script_paths_stay_identical_for_source_maps %s", (path) => {
    const frame = send(path).event.exception.values[0].stacktrace.frames[0];
    expect(frame.filename).toBe(path);
    expect(frame.abs_path).toBe(path);
  });
});
