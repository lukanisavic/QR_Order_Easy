// F215 (AS-167): kod stola je tajna i u adresi /<naziv-lokala>/<kod>; ne smije stići u Sentry.
import { describe, expect, it } from "vitest";
import { beforeSend } from "@/lib/sentry";
import { scrubBreadcrumb, scrubEvent, scrubSpan, scrubString } from "@/lib/sentry-scrub";

const CODE = "AbC123xyz987QwErTy4567";
const URL_ = `https://qr.example.rs/kafic-sank/${CODE}`;
const clean = (value: unknown) => {
  const text = JSON.stringify(value);
  expect(text).not.toContain(CODE);
  return text;
};

describe("AS-167 čišćenje nove adrese menija", () => {
  it("test_AS_167_event_request_url_transaction_and_exception_text_hide_the_code", () => {
    const event = beforeSend({
      request: { url: `${URL_}?x=1`, headers: { referer: URL_ } },
      transaction: `GET /kafic-sank/${CODE}`,
      exception: { values: [{ value: `Greška na ${URL_}.` }] },
      contexts: { trace: { data: { "url.path": `/kafic-sank/${CODE}`, "url.full": URL_, referrer: URL_ } } },
    });
    expect(clean(event)).toContain("https://qr.example.rs/kafic-sank/[token]");
    expect(event!.transaction).toBe("GET /kafic-sank/[token]");
  });

  it("test_AS_167_spans_and_navigation_breadcrumbs_hide_the_code", () => {
    const span = scrubSpan({ name: `/kafic-sank/${CODE}`, attributes: { "http.target": `/kafic-sank/${CODE}/`, "http.referer": URL_ } });
    expect(clean(span)).toContain("/kafic-sank/[token]");
    const crumb = scrubBreadcrumb({ category: "navigation", data: { from: `/kafic-sank/${CODE}`, to: `/m/${CODE}`, url: URL_ } });
    expect(clean(crumb)).toContain("/m/[token]");
    clean(scrubEvent({ breadcrumbs: [{ message: `fetch ${URL_}/nesto` }] }));
  });

  it("test_AS_167_any_name_part_is_covered_and_the_bare_code_url_too", () => {
    for (const path of [`/%C4%8Caffe/${CODE}`, `/Caffe.Bar/${CODE}`, `https://qr.example.rs/${CODE}`, `'/x/${CODE}'`, `/x/${CODE}#a`]) {
      expect(scrubString(path), path).not.toContain(CODE);
    }
  });

  it("test_AS_167_source_file_paths_and_longer_ids_are_left_alone", () => {
    for (const path of [
      "https://qr.example.rs/_next/static/chunks/AbC123xyz987QwErTy4567.js",
      "/var/task/.next/server/chunks/ssr/abcdefghijklmnopqrstuv_w.js",
      "/storage/v1/object/public/venue-images/123e4567-e89b-12d3-a456-426614174000/abc.webp",
    ]) {
      expect(scrubString(path)).toBe(path);
    }
  });
});
