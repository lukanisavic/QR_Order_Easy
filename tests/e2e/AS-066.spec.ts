import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

loadEnvConfig(process.cwd());

test.describe("F029 redosljed kategorija", () => {
  test("test_AS_066_owner_reorders_categories_and_order_is_persisted", async ({ page }, info) => {
    test.setTimeout(240_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    const userIds: string[] = [];
    const venueIds: string[] = [];
    try {
      const mkV = async (n: string) => {
        const r = await admin.from("venues").insert({ name: n, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
        venueIds.push(r.data!.id as string);
        return r.data!.id as string;
      };
      const vid = await mkV(`test-e2e-f29 Lokal ${sfx}`);
      const otherId = await mkV(`test-e2e-f29 Drugi ${sfx}`);
      await admin.from("categories").insert([
        { venue_id: vid, name: "Prva", position: 1 },
        { venue_id: vid, name: "Druga", position: 2 },
        { venue_id: vid, name: "Treća", position: 3 },
      ]);
      await admin.from("categories").insert([
        { venue_id: otherId, name: "TuđaA", position: 1 },
        { venue_id: otherId, name: "TuđaB", position: 2 },
      ]);
      const email = `test-e2e-f29-own-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: "Lozinka-123", email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "owner", username: `test.e29.${sfx}`.slice(0, 30), venue_id: vid, display_name: "own" });

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill("Lozinka-123");
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      await page.goto("/panel/kategorije");
      const names = () => page.getByTestId("category-name").allTextContents();
      await expect.poll(names, { timeout: 30_000 }).toEqual(["Prva", "Druga", "Treća"]);

      await page.getByRole("button", { name: "Pomjeri kategoriju Treća gore" }).click();
      await expect.poll(names, { timeout: 30_000 }).toEqual(["Prva", "Treća", "Druga"]);
      await page.getByRole("button", { name: "Pomjeri kategoriju Prva dolje" }).click();
      await expect.poll(names, { timeout: 30_000 }).toEqual(["Treća", "Prva", "Druga"]);

      // baza (isti upit koji koristi gost: order by position)
      const db = async (v: string) => (await admin.from("categories").select("name").eq("venue_id", v).order("position", { ascending: true })).data!.map((r) => r.name);
      expect(await db(vid)).toEqual(["Treća", "Prva", "Druga"]);
      await page.reload();
      await expect.poll(names, { timeout: 30_000 }).toEqual(["Treća", "Prva", "Druga"]);

      // nuspojava: tuđi lokal netaknut
      expect(await db(otherId)).toEqual(["TuđaA", "TuđaB"]);
    } finally {
      for (const id of venueIds) await admin.from("categories").delete().eq("venue_id", id);
      for (const id of userIds) await admin.from("profiles").delete().eq("id", id);
      for (const id of userIds) await admin.auth.admin.deleteUser(id);
      for (const id of venueIds) await admin.from("venues").delete().eq("id", id);
    }
  });
});
