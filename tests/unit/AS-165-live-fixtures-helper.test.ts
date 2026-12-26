// @vitest-environment node
// F163 / AS-165: pouzdanost automatskih testova — pomoćnik za žive testove ponavlja samo mrežne greške transporta.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { inCleanup, isSafeToRetry, makeRetryingFetch, RECOVERED_HEADER, RETRY_BUDGET_MS, runTag, uniqueSuffix, WRITE_TIMEOUT_MS } from "../helpers/live-fixtures";
import { collectCleanup } from "../helpers/loud-cleanup";
import { liveEnvProblem, liveRequired, missingLiveEnv } from "../helpers/live-env";
import { networkMessage } from "../helpers/retry";

const netErr = () => Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET", message: "read ECONNRESET" } });
const ok = (body: unknown = {}, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("AS-165 live fixtures helper", () => {
  it("test_AS_165_suffix_is_unique_across_calls_and_carries_run_tag", () => {
    const set = new Set(Array.from({ length: 500 }, () => uniqueSuffix()));
    expect(set.size).toBe(500);
    for (const s of set) expect(s).toContain(runTag());
    expect([...set].every((s) => /^[a-z0-9]+$/.test(s))).toBe(true);
  });

  it("test_AS_165_network_error_is_retried_then_succeeds", async () => {
    const base = vi.fn().mockRejectedValueOnce(netErr()).mockResolvedValueOnce(ok({ a: 1 }));
    const res = await makeRetryingFetch(base as unknown as typeof fetch, 3, 1)("https://x.invalid/rest/v1/venues");
    expect(res.status).toBe(200);
    expect(base).toHaveBeenCalledTimes(2);
  });

  it("test_AS_165_hung_request_times_out_and_is_retried", async () => {
    const hang = (_i: unknown, init?: RequestInit) =>
      new Promise<Response>((_res, rej) => init?.signal?.addEventListener("abort", () => rej(init.signal!.reason)));
    const base = vi.fn().mockImplementationOnce(hang).mockResolvedValueOnce(ok({ done: true }));
    const res = await makeRetryingFetch(base as unknown as typeof fetch, 3, 1, 20)("https://x.invalid/rest/v1/venues");
    expect(res.status).toBe(200);
    expect(base).toHaveBeenCalledTimes(2);
  });

  it("test_AS_165_caller_abort_is_not_retried", async () => {
    const ctl = new AbortController();
    ctl.abort();
    const base = vi.fn().mockRejectedValue(new DOMException("aborted", "AbortError"));
    await expect(makeRetryingFetch(base as unknown as typeof fetch, 3, 1)("https://x.invalid/", { signal: ctl.signal })).rejects.toThrow();
    expect(base).toHaveBeenCalledTimes(1);
  });

  it("test_AS_165_non_network_error_is_thrown_immediately", async () => {
    const base = vi.fn().mockRejectedValue(new Error("boom"));
    await expect(makeRetryingFetch(base as unknown as typeof fetch, 3, 1)("https://x.invalid/")).rejects.toThrow("boom");
    expect(base).toHaveBeenCalledTimes(1);
  });

  it("test_AS_165_network_error_is_thrown_after_all_attempts", async () => {
    const base = vi.fn().mockRejectedValue(netErr());
    await expect(makeRetryingFetch(base as unknown as typeof fetch, 3, 1)("https://x.invalid/")).rejects.toThrow("fetch failed");
    expect(base).toHaveBeenCalledTimes(3);
  });

  it("test_AS_165_application_errors_such_as_403_and_409_are_never_retried", async () => {
    for (const status of [400, 403, 409, 422, 500]) {
      const base = vi.fn().mockResolvedValue(ok({ message: "x" }, status));
      const res = await makeRetryingFetch(base as unknown as typeof fetch, 3, 1)("https://x.invalid/rest/v1/orders");
      expect(res.status).toBe(status);
      expect(base).toHaveBeenCalledTimes(1);
    }
  });

  it("test_AS_165_gateway_503_is_retried_and_last_response_is_returned", async () => {
    const base = vi.fn().mockResolvedValueOnce(ok({}, 503)).mockResolvedValueOnce(ok({}, 200));
    expect((await makeRetryingFetch(base as unknown as typeof fetch, 3, 1)("https://x.invalid/")).status).toBe(200);
    const always = vi.fn().mockResolvedValue(ok({}, 502));
    expect((await makeRetryingFetch(always as unknown as typeof fetch, 2, 1)("https://x.invalid/")).status).toBe(502);
    expect(always).toHaveBeenCalledTimes(2);
  });

  it("test_AS_165_user_created_before_connection_dropped_is_recovered_instead_of_already_registered", async () => {
    const user = { id: "u1", email: "A@Example.invalid" };
    const base = vi
      .fn()
      .mockRejectedValueOnce(netErr()) // prvi POST: odgovor izgubljen, server je korisnika napravio
      .mockResolvedValueOnce(ok({ code: "email_exists" }, 422)) // ponovljeni POST
      .mockResolvedValueOnce(ok({ users: [{ id: "x", email: "other@example.invalid" }, user] })); // GET spisak
    const res = await makeRetryingFetch(base as unknown as typeof fetch, 3, 1)("https://x.invalid/auth/v1/admin/users", {
      method: "POST",
      body: JSON.stringify({ email: "a@example.invalid", password: "p" }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(user);
    // F167: oporavak se ne maskira kao običan odgovor servera: jasno je označen i zapisan za čišćenje
    expect(res.headers.get(RECOVERED_HEADER)).toBe("existing-user");
  });

  it("test_AS_165_genuine_already_registered_without_prior_network_error_is_kept", async () => {
    const base = vi.fn().mockResolvedValue(ok({ code: "email_exists" }, 422));
    const res = await makeRetryingFetch(base as unknown as typeof fetch, 3, 1)("https://x.invalid/auth/v1/admin/users", {
      method: "POST",
      body: JSON.stringify({ email: "a@example.invalid" }),
    });
    expect(res.status).toBe(422);
    expect(base).toHaveBeenCalledTimes(1);
  });

  it("test_AS_165_recovery_gives_up_with_original_422_when_user_not_listed", async () => {
    const base = vi
      .fn()
      .mockRejectedValueOnce(netErr())
      .mockResolvedValueOnce(ok({}, 422))
      .mockResolvedValueOnce(ok({ users: [] }));
    const res = await makeRetryingFetch(base as unknown as typeof fetch, 3, 1)("https://x.invalid/auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email: "n@example.invalid" }) });
    expect(res.status).toBe(422);
    const bad = vi.fn().mockRejectedValueOnce(netErr()).mockResolvedValueOnce(ok({}, 422)).mockResolvedValueOnce(ok({}, 500));
    expect((await makeRetryingFetch(bad as unknown as typeof fetch, 3, 1)("https://x.invalid/auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email: "n@example.invalid" }) })).status).toBe(422);
  });

  it("test_AS_165_writes_are_never_retried_only_get_head_signin_and_create_user_are", async () => {
    const url = "https://x.invalid/rest/v1/orders";
    for (const method of ["POST", "PATCH", "PUT", "DELETE"]) {
      const netFail = vi.fn().mockRejectedValue(netErr());
      await expect(makeRetryingFetch(netFail as unknown as typeof fetch, 4, 1)(url, { method, body: "{}" })).rejects.toThrow("fetch failed");
      expect(netFail).toHaveBeenCalledTimes(1);
      const gw = vi.fn().mockResolvedValue(ok({}, 503));
      expect((await makeRetryingFetch(gw as unknown as typeof fetch, 4, 1)(url, { method })).status).toBe(503);
      expect(gw).toHaveBeenCalledTimes(1);
    }
    const rpc = vi.fn().mockRejectedValue(netErr());
    await expect(makeRetryingFetch(rpc as unknown as typeof fetch, 4, 1)("https://x.invalid/rest/v1/rpc/set_order_status", { method: "POST", body: "{}" })).rejects.toThrow();
    expect(rpc).toHaveBeenCalledTimes(1);
    for (const method of ["GET", "HEAD"]) {
      const base = vi.fn().mockRejectedValueOnce(netErr()).mockResolvedValueOnce(ok());
      expect((await makeRetryingFetch(base as unknown as typeof fetch, 4, 1)(url, { method })).status).toBe(200);
      expect(base).toHaveBeenCalledTimes(2);
    }
    const signin = vi.fn().mockRejectedValueOnce(netErr()).mockResolvedValueOnce(ok());
    expect((await makeRetryingFetch(signin as unknown as typeof fetch, 4, 1)("https://x.invalid/auth/v1/token?grant_type=password", { method: "POST", body: "{}" })).status).toBe(200);
    expect(isSafeToRetry("https://x.invalid/rest/v1/orders", { method: "POST" })).toBe(false);
    expect(isSafeToRetry(new Request("https://x.invalid/rest/v1/orders", { method: "DELETE" }))).toBe(false);
    expect(isSafeToRetry(new Request("https://x.invalid/rest/v1/orders"))).toBe(true);
  });

  it("test_AS_165_recovery_response_is_not_created_when_422_has_no_prior_network_error_and_header_absent", async () => {
    const base = vi.fn().mockResolvedValue(ok({ code: "email_exists" }, 422));
    const res = await makeRetryingFetch(base as unknown as typeof fetch, 3, 1)("https://x.invalid/auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email: "z@example.invalid" }) });
    expect(res.headers.get(RECOVERED_HEADER)).toBeNull();
  });

  it("test_AS_165_all_attempts_together_stay_within_budget_and_inside_the_test_timeout", async () => {
    const hang = (_i: unknown, init?: RequestInit) => new Promise<Response>((_res, rej) => init?.signal?.addEventListener("abort", () => rej(init.signal!.reason)));
    const base = vi.fn().mockImplementation(hang);
    const t0 = Date.now();
    await expect(makeRetryingFetch(base as unknown as typeof fetch, 50, 5, 40, 150)("https://x.invalid/rest/v1/venues")).rejects.toThrow();
    expect(Date.now() - t0).toBeLessThan(1_000);
    expect(base.mock.calls.length).toBeLessThan(50);
    // zadani rok mora stati u testTimeout/hookTimeout iz vitest.config.mts
    const cfg = readFileSync("vitest.config.mts", "utf8");
    const timeouts = [...cfg.matchAll(/(?:testTimeout|hookTimeout):\s*(\d+)/g)].map((m) => Number(m[1]));
    expect(timeouts.length).toBe(2);
    for (const t of timeouts) expect(RETRY_BUDGET_MS + 5_000).toBeLessThan(t);
  });

  it("test_AS_165_network_pattern_is_narrow_and_does_not_match_unrelated_errors", () => {
    expect(networkMessage(new Error("network"))).toBe(false);
    expect(networkMessage(new Error("Invalid network configuration"))).toBe(false);
    expect(networkMessage({ cause: { code: "UND_ERR_INVALID_ARG" } })).toBe(false);
    expect(networkMessage(new Error("fetch failed"))).toBe(true);
    expect(networkMessage({ cause: { code: "UND_ERR_SOCKET" } })).toBe(true);
    expect(networkMessage({ cause: { code: "ECONNRESET" } })).toBe(true);
  });

  it("test_AS_165_missing_live_env_fails_loudly_in_ci_and_with_require_live_but_not_for_plain_local_runs", () => {
    const full = { NEXT_PUBLIC_SUPABASE_URL: "u", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "k", SUPABASE_SECRET_KEY: "s" };
    expect(missingLiveEnv({})).toHaveLength(3);
    expect(missingLiveEnv({ ...full, SUPABASE_SECRET_KEY: "  " })).toEqual(["SUPABASE_SECRET_KEY"]);
    expect(liveEnvProblem({ REQUIRE_LIVE: "1" })).toMatch(/NEXT_PUBLIC_SUPABASE_URL/);
    expect(liveEnvProblem({ CI: "true", CI_REAL_DB: "1" })).not.toBeNull();
    expect(liveEnvProblem({})).toBeNull(); // lokalno bez zahtjeva: testovi se preskaču
    expect(liveEnvProblem({ CI: "true" })).toBeNull();
    expect(liveEnvProblem({ REQUIRE_LIVE: "1", ...full })).toBeNull();
    expect(liveRequired({ REQUIRE_LIVE: "0" })).toBe(false);
  });
});

describe("AS-165 F229 otpornija priprema i čišćenje", () => {
  const BASE = "https://x.invalid";
  const hang = (_i: unknown, init?: RequestInit) => new Promise<Response>((_res, rej) => init?.signal?.addEventListener("abort", () => rej(init.signal!.reason)));
  const slow = (ms: number) => (_i: unknown, init?: RequestInit) =>
    new Promise<Response>((res, rej) => {
      const id = setTimeout(() => res(ok()), ms);
      init?.signal?.addEventListener("abort", () => {
        clearTimeout(id);
        rej(init.signal!.reason);
      });
    });

  it("test_AS_165_single_attempt_write_gets_its_own_longer_deadline", async () => {
    const fetcher = (base: unknown) => makeRetryingFetch(base as typeof fetch, 3, 1, 10, 5_000, 500);
    const write = vi.fn().mockImplementation(slow(60));
    expect((await fetcher(write)(`${BASE}/rest/v1/venues`, { method: "POST", body: "{}" })).status).toBe(200);
    expect(write).toHaveBeenCalledTimes(1);
    // čitanje i dalje prekida zaglavljen pokušaj poslije kratkog roka i ponavlja ga
    const read = vi.fn().mockImplementationOnce(hang).mockResolvedValueOnce(ok());
    expect((await fetcher(read)(`${BASE}/rest/v1/venues`)).status).toBe(200);
    expect(read).toHaveBeenCalledTimes(2);
    expect(WRITE_TIMEOUT_MS).toBeGreaterThan(10_000);
    expect(WRITE_TIMEOUT_MS).toBeLessThanOrEqual(RETRY_BUDGET_MS);
  });

  it.each([`${BASE}/rest/v1/venues?id=eq.1`, `${BASE}/auth/v1/admin/users/abc`])("test_AS_165_cleanup_delete_is_retried_after_a_network_error_%s", async (url) => {
    const base = vi.fn().mockRejectedValueOnce(netErr()).mockResolvedValueOnce(ok());
    const failures = await collectCleanup(async (step) => {
      await step(makeRetryingFetch(base as unknown as typeof fetch, 3, 1)(url, { method: "DELETE" }).then(() => ({ error: null })));
    });
    expect(failures).toEqual([]);
    expect(base).toHaveBeenCalledTimes(2);
    // izvan čišćenja (provjera ponašanja) isto brisanje ima tačno jedan pokušaj
    expect(isSafeToRetry(url, { method: "DELETE" })).toBe(false);
  });

  it("test_AS_165_cleanup_never_retries_writes_that_could_create_a_second_row", async () => {
    await inCleanup(async () => {
      for (const [path, method] of [["rest/v1/venues", "POST"], ["rest/v1/venues", "PATCH"], ["rest/v1/rpc/cleanup_delete_venue", "POST"]]) {
        const base = vi.fn().mockRejectedValue(netErr());
        await expect(makeRetryingFetch(base as unknown as typeof fetch, 4, 1)(`${BASE}/${path}`, { method, body: "{}" })).rejects.toThrow("fetch failed");
        expect(base).toHaveBeenCalledTimes(1);
      }
    });
  });
});
