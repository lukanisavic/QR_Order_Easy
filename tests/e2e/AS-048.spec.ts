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
      const reads = async () => ({
        categories: (await ownerDb.from("categories").select("id").eq("venue_id", vid)).data ?? [],
        products: (await ownerDb.from("products").select("id").eq("venue_id", vid)).data ?? [],
        tables: (await ownerDb.from("tables").select("token").eq("venue_id", vid)).data ?? [],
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
      await page.goto("/panel");
      await expect(page).toHaveURL(/\/panel/, { timeout: 30_000 });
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
});
