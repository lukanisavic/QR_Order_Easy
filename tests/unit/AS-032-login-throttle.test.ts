// @vitest-environment node
// F123: dijeljeno (Postgres) ograničenje. Živi test na stvarnim funkcijama; ključevi imaju prefiks test-.
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { purgeAllowed } from "../helpers/live-purge";
import { LOGIN_RULE, REGISTER_RULE, clearAttempts, hitThrottle, isThrottled, recordAttempt, type ThrottleRule } from "@/lib/auth/login-throttle";
import { clientIp, normalizeIp } from "@/lib/auth/client-ip";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
const opts = liveOpts;

describe("clientIp", () => {
  it("test_AS_032_client_ip_prefers_real_ip_over_client_supplied_forwarded_for_then_unknown", () => {
    const h = (o: Record<string, string>) => ({ get: (n: string) => o[n] ?? null });
    expect(clientIp(h({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }))).toBe("1.2.3.4");
    expect(clientIp(h({ "x-real-ip": "9.9.9.9" }))).toBe("9.9.9.9");
    // klijent može dopisati x-forwarded-for; x-real-ip postavlja proxy i ima prednost
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6", "x-real-ip": "9.9.9.9" }))).toBe("9.9.9.9");
    expect(clientIp(h({}))).toBe("unknown");
  });
});

describe("clientIp IPv6 and header trust", () => {
  const h = (o: Record<string, string>) => ({ get: (n: string) => o[n] ?? null });
  it("test_AS_032_ipv6_addresses_in_the_same_slash64_share_one_address", () => {
    expect(normalizeIp("2001:db8:1:2:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:1:2::/64");
    expect(normalizeIp("2001:DB8:1:2::1")).toBe("2001:db8:1:2::/64");
    expect(normalizeIp("2001:db8:1:3::1")).not.toBe(normalizeIp("2001:db8:1:2::1"));
    expect(normalizeIp("::ffff:1.2.3.4")).toBe("1.2.3.4");
    expect(normalizeIp("1.2.3.4")).toBe("1.2.3.4");
  });
  it("test_AS_032_vercel_forwarded_for_is_preferred_over_client_supplied_x_forwarded_for", () => {
    expect(clientIp(h({ "x-vercel-forwarded-for": "7.7.7.7", "x-forwarded-for": "6.6.6.6, 7.7.7.7" }))).toBe("7.7.7.7");
  });
});

describe.skipIf(!have)("AS-032 dijeljeno ograničenje prijave (živa baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", opts);
  const anon = createClient(url ?? "http://localhost:54321", anonKey ?? "missing", opts);
  const sfx = uniqueSuffix();
  const ips = new Set<string>();
  const ip = (n: string) => {
    const v = `test-${sfx}-${n}`;
    ips.add(v);
    return v;
  };
  const rule = LOGIN_RULE;
  // F177: pokušaji su međusobno nezavisni upisi, pa idu paralelno. Desetine uzastopnih mrežnih poziva (upisi se ne ponavljaju
  // pri mrežnoj grešci) bili su razlog sporosti i povremenog pada pod opterećenjem punog suite-a; vremensko ograničenje se ne mijenja.
  const fail = async (id: string, from: string, n: number) => {
    await Promise.all(Array.from({ length: n }, () => rec(rule, id, from)));
  };

  // Svaki upis ide kroz rec(); čišćenje briše tačno te parove (paralelno).
  const used: [typeof LOGIN_RULE, string, string][] = [];
  const rec = async (r: typeof LOGIN_RULE, id: string, from: string) => {
    used.push([r, id, from]);
    await recordAttempt(admin, r, id, from);
  };
  afterAll(async () => {
    await Promise.all(used.map(([r, id, from]) => clearAttempts(admin, r, id, from)));
  }, 60_000);

  it("test_AS_032_blocks_after_max_failures_for_same_identifier_and_ip_case_insensitive", async () => {
    const id = `test-pera-${sfx}`;
    const a = ip("a");
    await fail(id.toUpperCase(), a, rule.maxPair - 1);
    expect(await isThrottled(admin, rule, id, a)).toBe(false);
    await rec(rule, ` ${id} `, a);
    expect(await isThrottled(admin, rule, id, a)).toBe(true);
  });

  it("test_AS_032_known_username_is_not_locked_out_for_a_different_ip", async () => {
    const id = `test-mika-${sfx}`;
    await fail(id, ip("attacker"), rule.maxPair);
    expect(await isThrottled(admin, rule, id, ip("attacker"))).toBe(true);
    expect(await isThrottled(admin, rule, id, ip("victim"))).toBe(false);
  });

  it("test_AS_032_clear_resets_pair_counter_after_success", async () => {
    const id = `test-zed-${sfx}`;
    const a = ip("z");
    await fail(id, a, rule.maxPair);
    expect(await isThrottled(admin, rule, id, a)).toBe(true);
    await clearAttempts(admin, rule, id, a);
    expect(await isThrottled(admin, rule, id, a)).toBe(false);
  });

  it("test_AS_032_counter_survives_a_new_client_instance_and_is_not_evicted_by_junk_identifiers", async () => {
    const id = `test-pera-${sfx}`;
    const a = ip("shared");
    await fail(id, a, rule.maxPair);
    await Promise.all(Array.from({ length: 30 }, (_, i) => rec(rule, `test-junk-${sfx}-${i}`, ip(`junk${i}`))));
    const other = createClient(url ?? "", secret ?? "", opts); // druga "instanca"
    expect(await isThrottled(other, rule, id, a)).toBe(true);
  });

  it("test_AS_032_throttle_functions_are_not_callable_by_anon", async () => {
    const { error } = await anon.rpc("auth_throttle_record", { p_scope: "login", p_key: "x", p_ip: "y" });
    expect(error).not.toBeNull();
    const r = await anon.rpc("auth_throttle_blocked", {
      p_scope: "login", p_key: "x", p_ip: "y", p_max_pair: 1, p_max_ip: 1, p_max_key: 1, p_window_seconds: 60,
    });
    expect(r.error).not.toBeNull();
  });

  it("test_AS_024_registration_throttled_per_ip_and_per_email", async () => {
    const email = `test-reg-${sfx}@x.test`;
    const a = ip("reg");
    await Promise.all(Array.from({ length: REGISTER_RULE.maxPair }, () => rec(REGISTER_RULE, email, a)));
    expect(await isThrottled(admin, REGISTER_RULE, email, a)).toBe(true);
    // drugi IP, drugi email: dozvoljeno
    expect(await isThrottled(admin, REGISTER_RULE, `other-${email}`, ip("reg2"))).toBe(false);
    // login i registracija imaju odvojene brojače
    expect(await isThrottled(admin, LOGIN_RULE, email, a)).toBe(false);
  });
  // F126: atomska funkcija (provjera + upis), vlastiti scope da ne dira prave brojače.
  const hitRule = (o: Partial<ThrottleRule> = {}): ThrottleRule => ({ scope: `test-${sfx}`, maxPair: 3, maxIp: 5, maxKey: 4, windowSeconds: 60, ...o });
  const hit = async (r: ThrottleRule, id: string, from: string) => {
    used.push([r, id, from]);
    return hitThrottle(admin, r, id, from);
  };

  it("test_AS_032_hit_blocks_the_attempt_over_the_pair_limit_and_does_not_record_blocked_attempts", async () => {
    const r = hitRule({ scope: `test-${sfx}-pair` });
    const a = ip("hp");
    const out = [];
    for (let i = 0; i < 5; i++) out.push(await hit(r, `test-hp-${sfx}`, a));
    expect(out).toEqual([false, false, false, true, true]);
    await clearAttempts(admin, r, `test-hp-${sfx}`, a);
    expect(await hit(r, `test-hp-${sfx}`, a)).toBe(false); // blokirani pokušaji nisu upisani: nakon reseta opet slobodno
  });

  it("test_AS_032_hit_enforces_the_per_ip_limit_across_different_identifiers", async () => {
    const r = hitRule({ scope: `test-${sfx}-ip`, maxPair: 10, maxIp: 4, maxKey: 10 });
    const a = ip("hip");
    const out = [];
    for (let i = 0; i < 5; i++) out.push(await hit(r, `test-hip-${sfx}-${i}`, a));
    expect(out).toEqual([false, false, false, false, true]);
    expect(await hit(r, `test-hip-${sfx}-x`, ip("hip-other"))).toBe(false);
  });

  it("test_AS_032_per_account_counter_blocks_only_ips_that_already_tried_that_account_not_a_clean_ip", async () => {
    const r = hitRule({ scope: `test-${sfx}-key`, maxPair: 10, maxIp: 50, maxKey: 3 });
    const id = `test-victim-${sfx}`;
    for (let i = 0; i < 3; i++) expect(await hit(r, id, ip(`atk${i}`))).toBe(false);
    expect(await hit(r, id, ip("atk0"))).toBe(true); // IP koji je već probao nalog je blokiran
    expect(await hit(r, id, ip("clean-victim"))).toBe(false); // čist IP nije
  });

  it("test_AS_032_window_expiry_unblocks_after_the_window_passes", async () => {
    const r = hitRule({ scope: `test-${sfx}-win`, maxPair: 1, windowSeconds: 1 });
    const a = ip("win");
    expect(await hit(r, `test-win-${sfx}`, a)).toBe(false);
    expect(await hit(r, `test-win-${sfx}`, a)).toBe(true);
    await new Promise((res) => setTimeout(res, 1300));
    expect(await hit(r, `test-win-${sfx}`, a)).toBe(false);
  });

  it("test_AS_032_clear_resets_only_the_pair_and_leaves_other_pairs_and_ip_counts", async () => {
    const r = hitRule({ scope: `test-${sfx}-clr`, maxPair: 1, maxIp: 100, maxKey: 100 });
    const a = ip("clr");
    await hit(r, `test-clr-a-${sfx}`, a);
    await hit(r, `test-clr-b-${sfx}`, a);
    await clearAttempts(admin, r, `test-clr-a-${sfx}`, a);
    expect(await hit(r, `test-clr-a-${sfx}`, a)).toBe(false);
    expect(await hit(r, `test-clr-b-${sfx}`, a)).toBe(true);
  });

  it("test_AS_032_concurrent_attempts_never_exceed_the_limit", async () => {
    const r = hitRule({ scope: `test-${sfx}-conc`, maxPair: 5, maxIp: 100, maxKey: 100 });
    const a = ip("conc");
    const results = await Promise.all(Array.from({ length: 20 }, () => hit(r, `test-conc-${sfx}`, a)));
    expect(results.filter((blocked) => !blocked)).toHaveLength(5);
    expect(results.filter(Boolean)).toHaveLength(15);
  });

  it("test_AS_024_concurrent_registrations_per_ip_never_exceed_the_ip_limit", async () => {
    const r = hitRule({ scope: `test-${sfx}-concip`, maxPair: 100, maxIp: 6, maxKey: 100 });
    const a = ip("concip");
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => hit(r, `test-concip-${sfx}-${i}`, a)));
    expect(results.filter((blocked) => !blocked)).toHaveLength(6);
  });

  it("test_AS_032_hit_function_is_not_callable_by_anon_or_authenticated_roles", async () => {
    const r = await anon.rpc("auth_throttle_hit", {
      p_scope: "login", p_key: "x", p_ip: "y", p_max_pair: 1, p_max_ip: 1, p_max_key: 1, p_window_seconds: 60,
    });
    expect(r.error).not.toBeNull();
  });
  it("test_AS_032_purge_is_not_callable_by_anon", async () => {
    const denied = await anon.rpc("auth_throttle_purge_test");
    expect(denied.error).not.toBeNull();
  });
  // F195: purge dira cijelu tabelu, pa se na produkciji ne poziva bez E2E_ALLOW_LIVE_PURGE=1 (CI: lokalni stack).
  it.skipIf(!purgeAllowed(url, process.env))("test_AS_032_purge_removes_test_address_rows_and_keeps_real_looking_ones", async () => {
    const from = ip("purge");
    const testKey = `test-purge-${sfx}@example.invalid`;
    const realKeys = [`test.ana.${sfx}@gmail.com`, "test.ana@gmail.com", `test-${sfx}-username`];
    const one = { ...rule, maxPair: 1 };
    for (const key of [testKey, ...realKeys]) await rec(rule, key, from);
    const purged = await admin.rpc("auth_throttle_purge_test");
    expect(purged.error).toBeNull();
    expect(await isThrottled(admin, one, testKey, from)).toBe(false);
    for (const key of realKeys) expect(await isThrottled(admin, one, key, from), key).toBe(true);
  });
});
