// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { makeRetryingFetch } from "../helpers/live-fixtures";
import { neverReachedServer, retryNet, WRITE_MARK } from "../helpers/retry";

describe("retryNet helper", () => {
  it("retries a result with a network error then succeeds", async () => {
    const fn = vi.fn().mockResolvedValueOnce({ error: { message: "TypeError: fetch failed" } }).mockResolvedValueOnce({ error: null, data: 1 });
    expect(await retryNet(fn, 3, 1)).toEqual({ error: null, data: 1 });
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it("retries thrown network errors but not other errors", async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error("fetch failed")).mockResolvedValueOnce("ok");
    expect(await retryNet(fn, 3, 1)).toBe("ok");
    const bad = vi.fn().mockRejectedValue(new Error("duplicate key"));
    await expect(retryNet(bad, 3, 1)).rejects.toThrow("duplicate key");
    expect(bad).toHaveBeenCalledTimes(1);
  });
  it("does not retry non-network error results", async () => {
    const fn = vi.fn().mockResolvedValue({ error: { message: "violates row-level security" } });
    await retryNet(fn, 3, 1);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it("test_AS_165_write_marked_network_error_result_is_not_rerun", async () => {
    const fn = vi.fn().mockResolvedValue({ error: { message: `TypeError: ${WRITE_MARK} fetch failed` } });
    expect(await retryNet(fn, 3, 1)).toEqual({ error: { message: `TypeError: ${WRITE_MARK} fetch failed` } });
    expect(fn).toHaveBeenCalledTimes(1);
    const thrown = vi.fn().mockRejectedValue(new Error(`${WRITE_MARK} fetch failed`));
    await expect(retryNet(thrown, 3, 1)).rejects.toThrow("fetch failed");
    expect(thrown).toHaveBeenCalledTimes(1);
  });
  it("test_AS_165_insert_through_fetch_layer_is_sent_once_when_connection_drops_but_get_is_retried", async () => {
    const reset = () => Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET", message: "read ECONNRESET" } });
    const post = vi.fn().mockRejectedValue(reset());
    const wrapped = makeRetryingFetch(post as unknown as typeof fetch, 4, 1);
    const insert = vi.fn(() => wrapped("https://x.invalid/rest/v1/venues", { method: "POST", body: "{}" }).then(() => ({ error: null })));
    await expect(retryNet(insert, 4, 1)).rejects.toThrow("fetch failed");
    expect(insert).toHaveBeenCalledTimes(1); // upis nije ponovljen
    expect(post).toHaveBeenCalledTimes(1);
    const get = vi.fn().mockRejectedValueOnce(reset()).mockResolvedValueOnce(new Response("{}"));
    expect((await makeRetryingFetch(get as unknown as typeof fetch, 4, 1)("https://x.invalid/rest/v1/venues")).status).toBe(200);
  });
  it("test_AS_165_write_that_never_reached_the_server_may_be_rerun", async () => {
    const refused = () => Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED", message: "connect ECONNREFUSED" } });
    expect(neverReachedServer(refused())).toBe(true);
    expect(neverReachedServer(Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } }))).toBe(false);
    const post = vi.fn().mockRejectedValueOnce(refused()).mockResolvedValueOnce(new Response("{}", { status: 201 }));
    const wrapped = makeRetryingFetch(post as unknown as typeof fetch, 4, 1);
    const insert = vi.fn(() => wrapped("https://x.invalid/rest/v1/venues", { method: "POST", body: "{}" }).then(() => ({ error: null })));
    await expect(retryNet(insert, 3, 1)).resolves.toEqual({ error: null });
    expect(insert).toHaveBeenCalledTimes(2);
  });
  it("returns last network-error result after exhausting attempts", async () => {
    const fn = vi.fn().mockResolvedValue({ error: { message: "fetch failed" } });
    expect(await retryNet(fn, 2, 1)).toEqual({ error: { message: "fetch failed" } });
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
