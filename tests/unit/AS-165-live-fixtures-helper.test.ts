// @vitest-environment node
// F163 / AS-165: pouzdanost automatskih testova — pomoćnik za žive testove ponavlja samo mrežne greške transporta.
import { describe, expect, it, vi } from "vitest";
import { makeRetryingFetch, runTag, uniqueSuffix } from "../helpers/live-fixtures";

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
});
