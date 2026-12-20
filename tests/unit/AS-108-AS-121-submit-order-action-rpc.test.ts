// @vitest-environment node
/**
 * F161: submitOrderAction stvarno prosljeđuje ključ idempotencije i očekivane cijene RPC-u `submit_order`,
 * a cijenu i naziv sa uređaja nikad ne šalje (AS-121); prazna korpa ne dolazi do baze (AS-108).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const rpc = vi.fn();
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc }) }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
import { submitOrderAction } from "@/app/m/[token]/actions";

const P1 = "123e4567-e89b-42d3-a456-426614174001";
const P2 = "123e4567-e89b-42d3-a456-426614174002";
const base = { token: "t".repeat(22), deviceToken: "dev-12345678" };

beforeEach(() => {
  rpc.mockReset();
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
});

describe("submitOrderAction -> RPC submit_order", () => {
  it("test_AS_121_action_forwards_idempotency_key_and_expected_prices_to_rpc", async () => {
    rpc.mockResolvedValue({ data: { ok: true, id: "o1", daily_number: 4 }, error: null });
    const r = await submitOrderAction({
      ...base,
      items: [{ productId: P1, quantity: 2, note: "bez šećera" }, { productId: P2, quantity: 1 }],
      note: "  opšta ",
      idempotencyKey: "key-12345678",
      expectedPrices: { [P1]: 1.5, [P2]: 3 },
    });
    expect(r).toEqual({ ok: true, data: { id: "o1", dailyNumber: 4 } });
    expect(rpc).toHaveBeenCalledTimes(1);
    const [name, args] = rpc.mock.calls[0];
    expect(name).toBe("submit_order");
    expect(args.p_idempotency_key).toBe("key-12345678");
    expect(args.p_expected_prices).toEqual({ [P1]: 1.5, [P2]: 3 });
    expect(args.p_table_token).toBe(base.token);
    expect(args.p_device_token).toBe(base.deviceToken);
    expect(args.p_note).toBe("opšta");
    expect(args.p_items).toEqual([
      { product_id: P1, quantity: 2, note: "bez šećera" },
      { product_id: P2, quantity: 1 },
    ]);
  });

  it("test_AS_121_action_never_sends_price_or_name_in_items_even_if_device_supplies_them", async () => {
    rpc.mockResolvedValue({ data: { ok: true, id: "o1", daily_number: 1 }, error: null });
    // strogi zod odbija višak polja pa se ništa ne šalje bazi
    const r = await submitOrderAction({ ...base, items: [{ productId: P1, quantity: 1, price: 0.01, name: "Hack" }] });
    expect(r.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("test_AS_121_price_changed_from_database_is_returned_with_new_prices", async () => {
    rpc.mockResolvedValue({ data: { ok: false, error: "price_changed", changes: [{ product_id: P1, name: "Espresso", price: 9 }] }, error: null });
    const r = await submitOrderAction({ ...base, items: [{ productId: P1, quantity: 1 }], expectedPrices: { [P1]: 1.5 } });
    expect(r).toMatchObject({ ok: false, error: "price_changed", changes: [{ productId: P1, name: "Espresso", price: 9 }] });
  });

  it("test_AS_108_empty_cart_is_rejected_before_database", async () => {
    expect(await submitOrderAction({ ...base, items: [] })).toEqual({ ok: false, error: "empty_cart" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("test_AS_121_omitted_key_and_prices_are_not_sent_as_empty_values", async () => {
    rpc.mockResolvedValue({ data: { ok: true, id: "o", daily_number: 1 }, error: null });
    await submitOrderAction({ ...base, items: [{ productId: P1, quantity: 1 }] });
    const args = rpc.mock.calls[0][1];
    expect("p_idempotency_key" in args).toBe(false);
    expect("p_expected_prices" in args).toBe(false);
  });
});
