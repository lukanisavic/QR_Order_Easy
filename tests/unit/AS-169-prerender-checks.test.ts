// @vitest-environment node
// F133 (M3 scrutiny 2. prolaz, FU 3): provjera prerender/streaming grešaka mora vidjeti tijela odgovora i izlaz dev servera.
import net from "node:net";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { portInUse, scanBody, scanOutput } from "../../scripts/prerender-checks.mjs";

const listen = (port: number, host: string) =>
  new Promise<net.Server | null>((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(null));
    s.listen(port, host, () => resolve(s));
  });
const close = (s: net.Server) => new Promise((r) => s.close(r));

describe("AS-169 check-prerender-warnings pomoćne provjere", () => {
  it("test_AS_169_streamed_error_in_body_after_200_is_detected", () => {
    const streamed = '<html><body><div id="__next_error__"></div><script>self.__next_f.push([1,"Error: boom"])</script></body></html>';
    expect(scanBody(streamed)).toContain("__next_error__");
    expect(scanBody("<html><body>Application error: a server-side exception has occurred</body></html>")).not.toEqual([]);
  });
  it("test_AS_169_clean_page_body_is_not_flagged", () => {
    expect(scanBody('<html><body><main data-area="panel"><h1>Panel lokala</h1></main></body></html>')).toEqual([]);
  });
  it("test_AS_169_dev_output_error_lines_and_prerender_warnings_are_detected_separately", () => {
    const out = [" ✓ Ready in 1s", " ⨯ Error: nešto je puklo", "Route \"/panel\": Uncached data was accessed outside of <Suspense>", "GET /prijava 200 in 20ms"].join("\n");
    const r = scanOutput(out);
    expect(r.errors.join("\n")).toContain("⨯");
    expect(r.prerender.join("\n")).toContain('Route "/panel"');
    expect(scanOutput(" ✓ Ready in 1s\nGET /prijava 200 in 20ms").errors).toEqual([]);
    expect(scanOutput("Error: x").errors).toHaveLength(1);
  });
  it("test_AS_169_port_in_use_on_ipv4_is_detected", async () => {
    const s = await listen(0, "127.0.0.1");
    expect(s).not.toBeNull();
    const port = (s!.address() as net.AddressInfo).port;
    try {
      expect(await portInUse(port)).toBe(true);
    } finally {
      await close(s!);
    }
    expect(await portInUse(port)).toBe(false);
  });
  it("test_AS_169_port_in_use_on_ipv6_loopback_is_detected_when_ipv6_available", async () => {
    const s = await listen(0, "::1");
    if (!s) return; // stroj bez IPv6 petlje: nema šta provjeriti
    const port = (s.address() as net.AddressInfo).port;
    try {
      expect(await portInUse(port)).toBe(true);
      expect(await portInUse(port, ["127.0.0.1"])).toBe(false); // dokaz da je zaista pogođen ::1, a ne 127.0.0.1
    } finally {
      await close(s);
    }
  });
  it("test_AS_169_script_reads_bodies_scans_dev_errors_and_cleans_up_on_signals", () => {
    const src = readFileSync(path.resolve(import.meta.dirname, "../../scripts/check-prerender-warnings.mjs"), "utf8");
    expect(src).toMatch(/scanBody\(body\)/);
    expect(src).toMatch(/errors: true/);
    expect(src).toMatch(/process\.on\("SIGINT"/);
    expect(src).toMatch(/process\.on\("SIGTERM"/);
  });
});
