// @vitest-environment node
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { generateTableToken, TABLE_TOKEN_RE } from "@/lib/qr/token";
import { retryNet } from "../helpers/retry";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

nextEnv.loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
const opts = liveOpts;

describe.skipIf(!have)("F136 token stola je nepromjenjiv (živa baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", opts);
  const owner = createClient(url ?? "http://localhost:54321", anonKey ?? "missing", opts);
  const suffix = uniqueSuffix();
  let venueId = "";
  let userId = "";
  let tableId = "";
  const token = generateTableToken();

  beforeAll(async () => {
    const v = await retryNet(() => admin.from("venues").insert({ name: `test-f136 ${suffix}`, status: "active" }).select().single());
    expect(v.error).toBeNull();
    venueId = v.data!.id;
    const email = `test-f136-${suffix}@example.invalid`;
    const password = randomPassword();
    const u = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    expect(u.error).toBeNull();
    userId = u.data.user!.id;
    const p = await retryNet(() =>
      admin.from("profiles").insert({ id: userId, role: "owner", username: `f136.${suffix}`, venue_id: venueId, display_name: "F136" }),
    );
    expect(p.error).toBeNull();
    const si = await retryNet(() => owner.auth.signInWithPassword({ email, password }));
    expect(si.error).toBeNull();
    const t = await retryNet(() => admin.from("tables").insert({ venue_id: venueId, name: "Sto", number: 1, token }).select().single());
    expect(t.error).toBeNull();
    tableId = t.data!.id;
  });

  afterAll(async () => {
    await loudCleanup(async (step) => {
      if (venueId) await step(admin.from("venues").delete().eq("id", venueId));
      if (userId) {
        await step(admin.from("profiles").delete().eq("id", userId));
        await step(admin.auth.admin.deleteUser(userId));
      }
    });
  });

  it("test_AS_086_owner_cannot_change_table_token_but_can_rename", async () => {
    const bad = await owner.from("tables").update({ token: generateTableToken() }).eq("id", tableId).select();
    expect(bad.error?.code).toBe("42501");
    const ok = await owner.from("tables").update({ name: "Terasa" }).eq("id", tableId).select().single();
    expect(ok.error).toBeNull();
    expect(ok.data?.token).toBe(token);
    const row = await admin.from("tables").select("token, name").eq("id", tableId).single();
    expect(row.data).toEqual({ token, name: "Terasa" });
  });

  it("test_AS_086_owner_toggle_active_keeps_token_and_service_role_may_change_it", async () => {
    const off = await owner.from("tables").update({ is_active: false }).eq("id", tableId).select().single();
    expect(off.error).toBeNull();
    expect(off.data?.token).toBe(token);
    const fresh = generateTableToken();
    const svc = await admin.from("tables").update({ token: fresh }).eq("id", tableId).select().single();
    expect(svc.error).toBeNull();
    expect(svc.data?.token).toBe(fresh);
  });

  it("test_AS_085_db_default_token_is_22_char_base62_and_unique", async () => {
    const rows = [2, 3, 4].map((n) => ({ venue_id: venueId, name: `D${n}`, number: n }));
    const ins = await admin.from("tables").insert(rows).select("token");
    expect(ins.error).toBeNull();
    const tokens = ins.data!.map((r) => r.token as string);
    expect(new Set(tokens).size).toBe(3);
    for (const t of tokens) expect(t).toMatch(TABLE_TOKEN_RE);
  });
});
