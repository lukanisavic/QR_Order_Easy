import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

/**
 * AS-066: Vlasnik može promijeniti redosljed kategorija i gost vidi kategorije
 *         u tom redosljedu.
 *
 * Owner half (F029): owner reorders via panel → DB order is persisted.
 * Guest half (F042): guest route (/m/[token]) shows categories in position order
 *                    via anon RPC call (no service key, no authenticated session).
 */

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
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "owner", username: `test.e29.${sfx}`.slice(0, 30), venue_id: vid, display_name: "own" });

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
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
      expect.soft(await collectCleanup(async (step) => {
        for (const id of venueIds) await step(admin.from("categories").delete().eq("venue_id", id));
        for (const id of userIds) await step(admin.from("profiles").delete().eq("id", id));
        for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
        for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});

test.describe("F042 gostova polovina redosljeda kategorija (AS-066)", () => {
  /**
   * Guest half of AS-066: the guest route /m/[token] shows categories in the
   * position order the owner set, using an anon (unauthenticated) RPC call.
   * No service key is used for the guest-side assertion.
   */
  test("test_AS_066_guest_sees_categories_in_owner_position_order_via_anon_route", async ({ page }, info) => {
    test.setTimeout(240_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");

    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });

    const venueIds: string[] = [];

    try {
      // Create a test venue
      const venueRes = await admin
        .from("venues")
        .insert({ name: `test-e2e-f42 Lokal ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() })
        .select("id")
        .single();
      const vid = venueRes.data!.id as string;
      venueIds.push(vid);

      // Create categories with explicit positions (order: Treća, Prva, Druga — owner moved Treća first)
      const catRes = await admin.from("categories").insert([
        { venue_id: vid, name: "Treća", position: 1 },
        { venue_id: vid, name: "Prva", position: 2 },
        { venue_id: vid, name: "Druga", position: 3 },
      ]).select("id, name, position");
      const catIds = catRes.data!.reduce<Record<string, string>>((m, c) => ({ ...m, [c.name as string]: c.id as string }), {});

      // Create visible products in each category so they appear on the guest menu
      await admin.from("products").insert([
        { venue_id: vid, category_id: catIds["Treća"], name: "Espresso", price: 1.5, is_hidden: false },
        { venue_id: vid, category_id: catIds["Prva"], name: "Koka-Kola", price: 2.0, is_hidden: false },
        { venue_id: vid, category_id: catIds["Druga"], name: "Pivo", price: 2.5, is_hidden: false },
      ]);

      // Create a table — token is auto-generated by the DB (private.new_table_token());
      // number is NOT NULL so we must supply it.
      const tableRes = await admin
        .from("tables")
        .insert({ venue_id: vid, number: 1, name: "Sto 1" })
        .select("token")
        .single();
      const token = tableRes.data!.token as string;

      // Visit guest route as an unauthenticated user (no login, no session)
      await page.goto(`/m/${token}`);
      await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });

      // Verify categories appear in position order (Treća first, then Prva, then Druga)
      const guestNames = () => page.getByTestId("category-name").allTextContents();
      await expect.poll(guestNames, { timeout: 30_000 }).toEqual(["Treća", "Prva", "Druga"]);

      // Side-effect: another venue's categories are NOT visible on this guest route
      const otherVenueRes = await admin
        .from("venues")
        .insert({ name: `test-e2e-f42 Drugi ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() })
        .select("id")
        .single();
      const otherId = otherVenueRes.data!.id as string;
      venueIds.push(otherId);
      await admin.from("categories").insert([{ venue_id: otherId, name: "TuđaKat", position: 1 }]);
      await admin.from("products").insert([{ venue_id: otherId, category_id: (await admin.from("categories").select("id").eq("venue_id", otherId).single()).data!.id, name: "NeštoTuđe", price: 1.0 }]);

      // After adding other venue data, reload — still only the original venue's categories appear
      await page.reload();
      await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
      const namesAfterReload = await guestNames();
      expect(namesAfterReload).not.toContain("TuđaKat");
      expect(namesAfterReload).toEqual(["Treća", "Prva", "Druga"]);
    } finally {
      // Cleanup: delete in dependency order
      expect.soft(await collectCleanup(async (step) => {
        for (const id of venueIds) {
          const catRows = await step(admin.from("categories").select("id").eq("venue_id", id));
          if (catRows.data) {
            for (const c of catRows.data) await step(admin.from("products").delete().eq("category_id", c.id as string));
          }
          await step(admin.from("categories").delete().eq("venue_id", id));
          await step(admin.from("tables").delete().eq("venue_id", id));
          await step(admin.from("venues").delete().eq("id", id));
        }
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
