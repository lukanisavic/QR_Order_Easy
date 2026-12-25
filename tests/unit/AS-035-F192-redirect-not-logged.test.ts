// @vitest-environment node
// F192 (AS-035): redirect()/notFound() iz Next.js nisu greške i ne idu u Sentry.
import { describe, expect, it } from "vitest";

import { dropControlFlowEvent, getSentryOptions, isFrameworkControlFlow } from "@/lib/sentry";

const redirectErr = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/prijava;307;" });
const notFoundErr = Object.assign(new Error("NEXT_HTTP_ERROR_FALLBACK;404"), { digest: "NEXT_HTTP_ERROR_FALLBACK;404" });

describe("F192 NEXT_REDIRECT šum", () => {
  it("test_AS_035_redirect_and_notfound_are_control_flow_real_errors_are_not", () => {
    expect(isFrameworkControlFlow(redirectErr)).toBe(true);
    expect(isFrameworkControlFlow(notFoundErr)).toBe(true);
    expect(isFrameworkControlFlow(new Error("db down"))).toBe(false);
    expect(isFrameworkControlFlow(null)).toBe(false);
  });
  it("test_AS_035_beforeSend_drops_redirect_events_and_keeps_real_ones", () => {
    expect(dropControlFlowEvent({}, { originalException: redirectErr })).toBeNull();
    expect(dropControlFlowEvent({ exception: { values: [{ value: "NEXT_REDIRECT" }] } })).toBeNull();
    const real = { exception: { values: [{ value: "boom" }] } };
    expect(dropControlFlowEvent(real, { originalException: new Error("boom") })).toBe(real);
  });
  it("test_AS_035_server_edge_and_client_sentry_init_install_the_filter", async () => {
    // F202: filter je dio zajedničkih opcija; beforeSend iz njih mora i dalje odbaciti redirect.
    const options = getSentryOptions("https://k@o1.ingest.de.sentry.io/1");
    expect(options?.beforeSend({}, { originalException: redirectErr })).toBeNull();
    for (const f of ["../../sentry.server.config.ts", "../../sentry.edge.config.ts", "../../src/instrumentation-client.ts"]) {
      const src = (await import("node:fs")).readFileSync(new URL(f, import.meta.url), "utf8");
      expect(src).toContain("Sentry.init(options)");
    }
  });
});
