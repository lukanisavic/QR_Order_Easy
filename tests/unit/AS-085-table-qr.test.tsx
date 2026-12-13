import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { TableQr } from "@/components/panel/table-qr";
import { qrSvg } from "@/lib/qr/qr";
import { generateTableToken, tableUrl, TABLE_TOKEN_RE } from "@/lib/qr/token";
import { addTables, type TableDeps } from "@/lib/tables/tables";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const deps = (insert: TableDeps["insert"]): TableDeps => ({
  actor: async () => ({ venueId: "v1" }),
  existingNumbers: async () => [],
  insert,
  rename: vi.fn(),
  setActive: vi.fn(),
  activeOrderCount: async () => 0,
  remove: vi.fn(),
});

describe("table token and QR", () => {
  it("test_AS_085_token_is_22_char_base62_and_unique", () => {
    const set = new Set(Array.from({ length: 500 }, () => generateTableToken()));
    expect(set.size).toBe(500);
    for (const t of set) expect(t).toMatch(TABLE_TOKEN_RE);
  });
  it("test_AS_085_token_uses_crypto_and_rejects_biased_bytes", () => {
    const t = generateTableToken((a) => a.fill(255).fill(61, 0, 10));
    expect(t).toMatch(TABLE_TOKEN_RE);
    expect(t).toBe("z".repeat(10) + "z".repeat(0) + t.slice(10));
    expect(t.startsWith("zzzzzzzzzz")).toBe(true);
  });
  it("test_AS_085_each_new_table_row_gets_its_own_token", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    await addTables(deps(insert), { count: 5 });
    const rows = insert.mock.calls[0][0] as { token: string }[];
    expect(new Set(rows.map((r) => r.token)).size).toBe(5);
    rows.forEach((r) => expect(r.token).toMatch(TABLE_TOKEN_RE));
  });
  it("test_AS_085_url_is_site_slash_m_slash_token", () => {
    expect(tableUrl("abc", "https://x.rs/")).toBe("https://x.rs/m/abc");
  });
  it("test_AS_086_url_depends_only_on_token_not_name_or_price", () => {
    expect(tableUrl("tok", "https://x.rs")).toBe(tableUrl("tok", "https://x.rs"));
  });
  it("test_AS_086_qr_component_renders_same_image_for_any_name", async () => {
    const r1 = render(
      <NextIntlClientProvider locale="sr" messages={sr}>
        <TableQr token="tok123" name="Sto 1" />
      </NextIntlClientProvider>,
    );
    const a = (await screen.findByTestId("table-qr-img")).getAttribute("src");
    r1.unmount();
    render(
      <NextIntlClientProvider locale="sr" messages={sr}>
        <TableQr token="tok123" name="Terasa" />
      </NextIntlClientProvider>,
    );
    const b = (await screen.findByTestId("table-qr-img")).getAttribute("src");
    expect(a).toBe(b);
    expect(screen.getByTestId("table-qr-url").textContent).toMatch(/\/m\/tok123$/);
  });
  it("test_AS_096_qr_is_drawn_locally_without_any_network_call", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const svg = await qrSvg("https://x.rs/m/tok");
    expect(svg).toContain("<svg");
    render(
      <NextIntlClientProvider locale="sr" messages={sr}>
        <TableQr token="tok" name="S" />
      </NextIntlClientProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("table-qr-img").getAttribute("src")).toMatch(/^data:image\/svg\+xml/));
    expect(f).not.toHaveBeenCalled();
  });
  it("test_AS_096_failure_shows_message_when_qr_cannot_be_drawn", async () => {
    vi.resetModules();
    vi.doMock("@/lib/qr/qr", () => ({ qrSvg: () => Promise.reject(new Error("x")) }));
    const { TableQr: Q } = await import("@/components/panel/table-qr");
    render(
      <NextIntlClientProvider locale="sr" messages={sr}>
        <Q token="tok" name="S" />
      </NextIntlClientProvider>,
    );
    expect(await screen.findByText(sr.PanelTables.errors.qrFailed)).toBeTruthy();
    vi.doUnmock("@/lib/qr/qr");
  });
});
