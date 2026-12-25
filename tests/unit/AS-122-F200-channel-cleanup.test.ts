// F200: ako pretplata baci grešku, kanal se uklanja da bi novi pokušaj krenuo od čistog.
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { subscribeToVenueOrders } from "@/lib/realtime/orders-channel";

describe("F200 kanal porudžbina", () => {
  it("test_AS_122_throwing_subscribe_removes_the_half_built_channel_and_rethrows", () => {
    const channel = { on: () => channel, subscribe: () => { throw new Error("socket"); } };
    const removeChannel = vi.fn();
    const client = { channel: () => channel, removeChannel } as unknown as SupabaseClient;
    expect(() => subscribeToVenueOrders(client, "v1", { onChange() {}, onDelete() {}, onConnected() {}, onState() {} })).toThrow("socket");
    expect(removeChannel).toHaveBeenCalledWith(channel);
  });
});
