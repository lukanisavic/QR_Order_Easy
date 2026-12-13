// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { retryNet } from "../helpers/retry";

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
  it("returns last network-error result after exhausting attempts", async () => {
    const fn = vi.fn().mockResolvedValue({ error: { message: "fetch failed" } });
    expect(await retryNet(fn, 2, 1)).toEqual({ error: { message: "fetch failed" } });
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
