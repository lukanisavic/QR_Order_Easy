import { isValidElement, type ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireRole, connection } = vi.hoisted(() => ({ requireRole: vi.fn(), connection: vi.fn(async () => undefined) }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection }));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole }));

import { PageGuard } from "@/components/auth/page-guard";

type Props = { area: string; children: unknown };
async function runGuard(area: "admin" | "panel" | "osoblje", child: ReactElement) {
  const suspense = PageGuard({ area, children: child }) as ReactElement<{ children: ReactElement<Props> }>;
  const guard = suspense.props.children;
  return (guard.type as (p: Props) => Promise<ReactElement>)(guard.props);
}

describe("PageGuard", () => {
  beforeEach(() => {
    requireRole.mockReset();
    connection.mockClear();
  });
  it("test_AS_037_guard_checks_the_area_role_before_returning_children", async () => {
    const order: string[] = [];
    connection.mockImplementationOnce(async () => void order.push("connection"));
    requireRole.mockImplementationOnce(async () => void order.push("requireRole"));
    const child = <p>tajni sadržaj</p>;
    const out = await runGuard("admin", child);
    expect(requireRole).toHaveBeenCalledWith("admin");
    expect(order).toEqual(["connection", "requireRole"]);
    expect(isValidElement(out)).toBe(true);
    expect((out.props as { children: unknown }).children).toBe(child);
  });
  it("test_AS_038_guard_never_returns_children_when_role_is_wrong", async () => {
    requireRole.mockRejectedValueOnce(new Error("NEXT_REDIRECT"));
    await expect(runGuard("panel", <p>vlasnički sadržaj</p>)).rejects.toThrow("NEXT_REDIRECT");
  });
});
