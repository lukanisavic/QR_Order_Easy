"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";
import { addTables, deleteTable, renameTable, setTableActive, type TableDeps, type TableResult } from "@/lib/tables/tables";

async function run(fn: (deps: TableDeps) => Promise<TableResult>): Promise<TableResult> {
  try {
    const supabase = await createClient();
    const access = await getVenueAccess(supabase);
    const deps: TableDeps = {
      actor: async () => (access.kind === "allowed" && access.role === "owner" ? { venueId: access.venueId } : null),
      existingNumbers: async (venueId) => {
        const r = await supabase.from("tables").select("number").eq("venue_id", venueId);
        return r.error ? null : (r.data ?? []).map((x) => x.number);
      },
      insert: async (rows) => ({ error: (await supabase.from("tables").insert(rows)).error }),
      rename: async (venueId, id, name) => {
        const r = await supabase.from("tables").update({ name }).eq("id", id).eq("venue_id", venueId).select("id");
        return { data: r.data, error: r.error };
      },
      setActive: async (venueId, id, active) => {
        const r = await supabase.from("tables").update({ is_active: active }).eq("id", id).eq("venue_id", venueId).select("id");
        return { data: r.data, error: r.error };
      },
      activeOrderCount: async (venueId, id) => {
        const r = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", venueId).eq("table_id", id).not("status", "in", "(served,rejected)");
        return r.error ? null : (r.count ?? 0);
      },
      remove: async (venueId, id) => {
        const r = await supabase.from("tables").delete().eq("id", id).eq("venue_id", venueId).select("id");
        return { data: r.data, error: r.error };
      },
    };
    const result = await fn(deps);
    if (result.ok) revalidatePath("/panel/stolovi");
    else if (result.error === "generic") Sentry.captureMessage("table change failed");
    return result;
  } catch (e) {
    Sentry.captureException(e);
    return { ok: false, error: "generic" };
  }
}

export async function addTablesAction(input: unknown): Promise<TableResult> {
  return run((d) => addTables(d, input));
}
export async function renameTableAction(input: unknown): Promise<TableResult> {
  return run((d) => renameTable(d, input));
}
export async function deleteTableAction(input: unknown): Promise<TableResult> {
  return run((d) => deleteTable(d, input));
}
export async function setTableActiveAction(input: unknown): Promise<TableResult> {
  return run((d) => setTableActive(d, input));
}
