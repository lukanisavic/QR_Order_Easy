// F052: Realtime pretplata na porudžbine lokala (postgres_changes, filtrirano po venue_id; RLS važi za authenticated).
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";

export type ConnectionState = "connected" | "disconnected";

export type OrdersChannelHandlers = {
  /** Promjena reda u orders (insert/update); `id` je id porudžbine. */
  onChange: (id: string) => void;
  onDelete: (id: string) => void;
  /** Svaki put kad kanal postane aktivan (prvi put i poslije prekida): pozivalac ponovo učitava listu. */
  onConnected: () => void;
  onState: (s: ConnectionState) => void;
  /** F058: promjene u service_requests (pozivi i plaćanje) na istom kanalu; izostavljeno = ne prati se. */
  requests?: { onChange: (id: string) => void; onDelete: (id: string) => void };
};

/** Mapira status kanala u stanje veze; nepoznati statusi se ignorišu (null). */
export function connectionFromStatus(status: string): ConnectionState | null {
  if (status === "SUBSCRIBED") return "connected";
  if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") return "disconnected";
  return null;
}

export function subscribeToVenueOrders(
  client: SupabaseClient,
  venueId: string,
  h: OrdersChannelHandlers,
): { unsubscribe: () => void } {
  let builder = client.channel(`staff-orders-${venueId}`);
  const req = h.requests;
  if (req) {
    builder = builder.on("postgres_changes", { event: "*", schema: "public", table: "service_requests", filter: `venue_id=eq.${venueId}` }, (p) => {
      if (p.eventType === "DELETE") {
        const id = (p.old as { id?: string }).id;
        if (id) req.onDelete(id);
        return;
      }
      const id = (p.new as { id?: string }).id;
      if (id) req.onChange(id);
    });
  }
  let channel: RealtimeChannel;
  try {
    channel = builder
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `venue_id=eq.${venueId}` }, (p) => {
        if (p.eventType === "DELETE") {
          const id = (p.old as { id?: string }).id;
          if (id) h.onDelete(id);
          return;
        }
        const id = (p.new as { id?: string }).id;
        if (id) h.onChange(id);
      })
      .subscribe((status) => {
        const s = connectionFromStatus(status);
        if (!s) return;
        h.onState(s);
        if (s === "connected") h.onConnected();
      });
  } catch (e) {
    void client.removeChannel(builder); // F200: inače bi novi pokušaj dobio isti, poluspojen kanal
    throw e;
  }
  return { unsubscribe: () => void client.removeChannel(channel) };
}
