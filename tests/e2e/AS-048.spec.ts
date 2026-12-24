import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

loadEnvConfig(process.cwd());

test.describe("F128 AS-048 lokal radi poslije ponovnog uključivanja", () => {
  test("test_AS_048_owner_works_through_ui_and_rls_after_reenable", async ({ page, browser }, info) => {
    test.setTimeout(300_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const name = `test-e2e-f128 Lokal ${sfx}`;
    const userIds: string[] = [];
    const venueIds: string[] = [];
    const supCtx = await browser.newContext();
    try {
      const v = await admin.from("venues").insert({ name, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
      const vid = v.data!.id as string;
      venueIds.push(vid);
      const cat = await admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single();
      await admin.from("products").insert({ venue_id: vid, category_id: cat.data!.id, name: "Sok", price: 2.5 });
      const tbl = await admin.from("tables").insert({ venue_id: vid, name: "Sto 1", number: 1 }).select("token").single();
      const mkUser = async (tag: string, role: "owner" | "superadmin", venueId: string | null) => {
        const email = `test-e2e-f128-${tag}-${sfx}@example.invalid`;
        const c = await admin.auth.admin.createUser({ email, password: "Lozinka-123", email_confirm: true });
        userIds.push(c.data.user!.id);
        await admin.from("profiles").insert({ id: c.data.user!.id, role, username: `test.e128${tag}.${sfx}`.slice(0, 30), venue_id: venueId, display_name: tag });
        return email;
      };
      const ownerEmail = await mkUser("own", "owner", vid);
      const supEmail = await mkUser("sup", "superadmin", null);

      // vlasnik se prijavljuje kroz UI
      const login = async (p: typeof page, who: string) => {
        await p.goto("/prijava");
        await p.getByLabel("Korisničko ime ili email").fill(who);
        await p.getByLabel("Lozinka").fill("Lozinka-123");
        await p.getByRole("button", { name: "Prijavi se" }).click();
      };
      await login(page, ownerEmail);
      await expect(page).toHaveURL(/\/panel/, { timeout: 30_000 });

      // čitanja sa korisničkim tokenom vlasnika (ne service ključem)
      const ownerDb = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
      const si = await ownerDb.auth.signInWithPassword({ email: ownerEmail, password: "Lozinka-123" });
      expect(si.error).toBeNull();
      // greška upita NIJE "0 redova": svako čitanje mora uspjeti, pa prazan rezultat dolazi od RLS-a, ne od pokvarenog upita
      const rows = async <T,>(q: PromiseLike<{ data: T[] | null; error: { message: string } | null }>) => {
        const r = await q;
        expect(r.error, r.error?.message).toBeNull();
        return r.data ?? [];
      };
      const reads = async () => ({
        categories: await rows(ownerDb.from("categories").select("id").eq("venue_id", vid)),
        products: await rows(ownerDb.from("products").select("id").eq("venue_id", vid)),
        tables: await rows(ownerDb.from("tables").select("token").eq("venue_id", vid)),
      });
      const live = await reads();
      expect(live.categories).toHaveLength(1);
      expect(live.products).toHaveLength(1);
      expect(live.tables.map((t) => t.token)).toEqual([tbl.data!.token]);

      // superadmin isključuje kroz UI
      const sp = await supCtx.newPage();
      await login(sp, supEmail);
      await expect(sp).toHaveURL(/\/admin$/, { timeout: 30_000 });
      const card = sp.getByTestId("venue-card").filter({ hasText: name });
      await card.getByRole("button", { name: "Isključi" }).click();
      await sp.getByRole("button", { name: "Da, isključi" }).click();
      await expect(card.getByTestId("venue-status")).toHaveText("Isključen", { timeout: 30_000 });

      // tokom isključenja: /iskljucen i RLS čitanja ne vraćaju ništa
      await page.goto("/panel");
      await expect(page).toHaveURL(/\/iskljucen/, { timeout: 30_000 });
      const off = await reads();
      expect(off.categories).toHaveLength(0);
      expect(off.products).toHaveLength(0);
      expect(off.tables).toHaveLength(0);

      // ponovo uključi
      await card.getByRole("button", { name: "Uključi" }).click();
      await expect(card.getByTestId("venue-status")).toHaveText("Proba", { timeout: 30_000 });

      // poslije: panel radi, a isti token vlasnika čita iste podatke i isti QR token
      // HTTP odgovor (bez praćenja preusmjeravanja): 200 i sadržaj panela, ne /iskljucen
      const res = await page.request.get("/panel", { maxRedirects: 0 });
      expect(res.status()).toBe(200);
      const body = await res.text();
      expect(body).toContain('data-area="panel"');
      expect(body).not.toContain("NEXT_REDIRECT");
      // i u pregledniku: čekamo da se stranica smiri pa tražimo stvarni naslov panela (ne samo URL)
      await page.goto("/panel");
      await expect(page.locator('main[data-area="panel"] h1')).toBeVisible({ timeout: 30_000 });
      await expect(page).toHaveURL(/\/panel$/);
      await expect(page).not.toHaveURL(/\/iskljucen/);
      const back = await reads();
      expect(back.categories).toHaveLength(1);
      expect(back.products).toHaveLength(1);
      expect(back.tables.map((t) => t.token)).toEqual([tbl.data!.token]);
    } finally {
      await supCtx.close();
      for (const id of userIds) await admin.from("profiles").delete().eq("id", id);
      for (const id of userIds) await admin.auth.admin.deleteUser(id);
      for (const id of venueIds) await admin.from("venues").delete().eq("id", id);
    }
  });

  test("test_AS_048_reenable_with_future_paid_until_gives_active_and_owner_and_staff_work_again", async ({ page, browser }, info) => {
    test.setTimeout(300_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    const sfx = `${Date.now().toString(36)}${info.project.name.length}b`;
    const name = `test-e2e-f133 Lokal ${sfx}`;
    const userIds: string[] = [];
    const venueIds: string[] = [];
    const supCtx = await browser.newContext();
    const stfCtx = await browser.newContext();
    try {
      const paidUntil = `${new Date().getUTCFullYear() + 2}-06-30`;
      const v = await admin.from("venues").insert({ name, status: "disabled", paid_until: paidUntil, trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
      const vid = v.data!.id as string;
      venueIds.push(vid);
      const mkUser = async (tag: string, role: "owner" | "staff" | "superadmin", venueId: string | null) => {
        const email = `test-e2e-f133-${tag}-${sfx}@example.invalid`;
        const c = await admin.auth.admin.createUser({ email, password: "Lozinka-123", email_confirm: true });
        userIds.push(c.data.user!.id);
        await admin.from("profiles").insert({ id: c.data.user!.id, role, username: `test.e133${tag}.${sfx}`.slice(0, 30), venue_id: venueId, display_name: tag });
        return email;
      };
      const ownerEmail = await mkUser("own", "owner", vid);
      const staffEmail = await mkUser("stf", "staff", vid);
      const supEmail = await mkUser("sup", "superadmin", null);
      const login = async (p: typeof page, who: string) => {
        await p.goto("/prijava");
        await p.getByLabel("Korisničko ime ili email").fill(who);
        await p.getByLabel("Lozinka").fill("Lozinka-123");
        await p.getByRole("button", { name: "Prijavi se" }).click();
      };
      // dok je isključen: osoblje je blokirano
      const sf = await stfCtx.newPage();
      await login(sf, staffEmail);
      await expect(sf).toHaveURL(/\/iskljucen/, { timeout: 30_000 });

      const sp = await supCtx.newPage();
      await login(sp, supEmail);
      await expect(sp).toHaveURL(/\/admin$/, { timeout: 30_000 });
      const card = sp.getByTestId("venue-card").filter({ hasText: name });
      await card.getByRole("button", { name: "Uključi" }).click();
      await expect(card.getByTestId("venue-status")).toHaveText("Aktivan (plaćen)", { timeout: 30_000 });
      expect((await admin.from("venues").select("status, paid_until").eq("id", vid).single()).data).toEqual({ status: "active", paid_until: paidUntil });

      await login(page, ownerEmail);
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      const own = await page.request.get("/panel", { maxRedirects: 0 });
      expect(own.status()).toBe(200);
      expect(await own.text()).toContain('data-area="panel"');

      await sf.goto("/osoblje");
      await expect(sf).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
      const stf = await sf.request.get("/osoblje", { maxRedirects: 0 });
      expect(stf.status()).toBe(200);
      expect(await stf.text()).toContain('data-area="osoblje"');
    } finally {
      await supCtx.close();
      await stfCtx.close();
      for (const id of userIds) await admin.from("profiles").delete().eq("id", id);
      for (const id of userIds) await admin.auth.admin.deleteUser(id);
      for (const id of venueIds) await admin.from("venues").delete().eq("id", id);
    }
  });
});
