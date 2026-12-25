// @vitest-environment node
// F202 (AS-167): greške idu u Sentry bez lozinki i ličnih podataka, uz sačuvan stack trace, rutu i okruženje.
import { createStackParser, createTransport } from "@sentry/core";
import { ServerRuntimeClient } from "@sentry/core/server";
import { describe, expect, it } from "vitest";

import { getSentryOptions } from "@/lib/sentry";

const options = () => getSentryOptions("https://k@o1.ingest.de.sentry.io/1")!;
const SECRETS = ["Tajna-Lozinka-1", "marko_konobar", "gazda@example.test", "203.0.113.77", "kolacic-tajni", "QrTokenStola123"];
const clean = (value: unknown) => {
  const text = JSON.stringify(value);
  for (const s of SECRETS) expect(text).not.toContain(s);
};

describe("AS-167 F202 SDK ne skuplja lične podatke", () => {
  it("test_AS_167_sdk_resolves_data_collection_with_bodies_cookies_and_user_info_off", () => {
    // Ono što SDK stvarno primjenjuje (ne ime opcije): mrtva opcija bi ostavila podrazumijevano "sve uključeno".
    const client = new ServerRuntimeClient({
      ...options(),
      integrations: [],
      stackParser: createStackParser(),
      transport: (o) => createTransport(o as Parameters<typeof createTransport>[0], async () => ({})),
    });
    const resolved = client.getDataCollectionOptions();
    expect(resolved).toMatchObject({
      userInfo: false,
      cookies: false,
      httpBodies: [],
      httpHeaders: { request: false, response: false },
      urlQueryParams: false,
      stackFrameVariables: false,
      databaseQueryData: false,
    });
  });

  it("test_AS_167_before_send_removes_body_cookies_ip_and_user_but_keeps_stack_route_environment", () => {
    const event = options().beforeSend({
      environment: "production",
      transaction: "POST /prijava",
      user: { ip_address: "203.0.113.77", email: "gazda@example.test" },
      request: {
        url: "https://x.test/prijava?next=gazda@example.test",
        data: "identifier=marko_konobar&password=Tajna-Lozinka-1",
        cookies: { sb: "kolacic-tajni" },
        query_string: "u=marko_konobar",
        headers: { "User-Agent": "UA", cookie: "sb=kolacic-tajni", "x-forwarded-for": "203.0.113.77" },
      },
      exception: {
        values: [{ type: "Error", value: "duplicate gazda@example.test", stacktrace: { frames: [{ filename: "app:///a.js", lineno: 3, vars: { p: "Tajna-Lozinka-1" } }] } }],
      },
      extra: {
        rpc: "submit_order",
        password: "Tajna-Lozinka-1",
        __serialized__: { code: "23505", details: "Key (username)=(marko_konobar) already exists.", message: "Key (username)=(marko_konobar)" },
      },
      contexts: { nextjs: { request_path: "/m/QrTokenStola123?x=marko_konobar", router_path: "/m/[token]" } },
      breadcrumbs: [{ data: { url: "https://db.test/rest/v1/profiles?username=eq.marko_konobar", "http.query": "?username=eq.marko_konobar" } }],
    } as never) as unknown as Record<string, never>;

    clean(event);
    expect(event).toMatchObject({
      environment: "production",
      transaction: "POST /prijava",
      request: { url: "https://x.test/prijava", headers: { "User-Agent": "UA" } },
      exception: { values: [{ type: "Error", stacktrace: { frames: [{ filename: "app:///a.js", lineno: 3 }] } }] },
      extra: { rpc: "submit_order", __serialized__: { code: "23505" } },
      contexts: { nextjs: { request_path: "/m/[token]", router_path: "/m/[token]" } },
    });
    expect(event).not.toHaveProperty("user");
  });

  it("test_AS_167_spans_lose_query_strings_ip_headers_and_bodies", () => {
    const span = options().beforeSendSpan({
      name: "GET /m/QrTokenStola123",
      attributes: {
        "url.full": "https://db.test/rest/v1/profiles?select=id&username=eq.marko_konobar",
        "url.query": "username=eq.marko_konobar",
        "client.address": "203.0.113.77",
        "user.email": "gazda@example.test",
        "http.request.header.cookie": "kolacic-tajni",
        "http.request.body.data": "Tajna-Lozinka-1",
        "http.response.status_code": 500,
      },
    });
    clean(span);
    expect(span).toEqual({ name: "GET /m/[token]", attributes: { "url.full": "https://db.test/rest/v1/profiles", "http.response.status_code": 500 } });
  });

  it("test_AS_167_console_and_fetch_breadcrumbs_are_scrubbed", () => {
    const scrub = options().beforeBreadcrumb;
    const consoleCrumb = scrub({ category: "console", message: "pao upit za gazda@example.test", data: { arguments: ["Tajna-Lozinka-1"] } });
    const fetchCrumb = scrub({ category: "http", data: { url: "/rest/v1/profiles?username=eq.marko_konobar", status_code: 500 } });
    clean([consoleCrumb, fetchCrumb]);
    expect(consoleCrumb.message).toBe("pao upit za [email]");
    expect(fetchCrumb.data).toEqual({ url: "/rest/v1/profiles", status_code: 500 });
  });

  it("test_AS_167_redirect_events_are_still_dropped_and_cycles_do_not_hang", () => {
    expect(options().beforeSend({ exception: { values: [{ value: "NEXT_REDIRECT" }] } })).toBeNull();
    const extra: Record<string, unknown> = { a: "x" };
    extra.self = extra;
    expect(options().beforeSend({ extra } as never)).not.toBeNull();
  });
});
