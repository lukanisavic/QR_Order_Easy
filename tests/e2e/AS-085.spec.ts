import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

test.describe("F035 QR stolova", () => {
  test("test_AS_085_AS_086_AS_096_qr_has_stable_unique_token_url", async ({ page }, info) => {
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
      const vid = await mkV(`test-e2e-f35 Lokal ${sfx}`);
      const otherId = await mkV(`test-e2e-f35 Drugi ${sfx}`);
      await admin.from("tables").insert({ venue_id: otherId, number: 1, name: "Tuđi sto" });
      const email = `test-e2e-f35-own-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "owner", username: `test.e35.${sfx}`.slice(0, 30), venue_id: vid, display_name: "own" });
      const tokens = async () => ((await admin.from("tables").select("name, token").eq("venue_id", vid).order("number")).data ?? []) as { name: string; token: string }[];
      const external: string[] = [];
      page.on("request", (r) => {
        const u = new URL(r.url());
        if (!["localhost", "127.0.0.1"].includes(u.hostname) && !u.hostname.endsWith("supabase.co") && !u.hostname.endsWith("sentry.io") && !u.protocol.startsWith("data")) external.push(r.url());
      });

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      await page.goto("/panel/stolovi");
      await page.getByLabel("Broj stolova (1–50)").fill("3");
      await page.getByRole("button", { name: "Dodaj stolove" }).click();
      await expect(page.getByTestId("table-qr")).toHaveCount(3, { timeout: 30_000 });

      // AS-085: jedinstveni tokeni, QR sadrži /<naziv-lokala>/<token> (F215)
      const before = await tokens();
      expect(new Set(before.map((r) => r.token)).size).toBe(3);
      before.forEach((r) => expect(r.token).toMatch(/^[0-9A-Za-z]{22}$/));
      const urls = await page.getByTestId("table-qr-url").allTextContents();
      urls.forEach((u) => expect(new URL(u).pathname.split("/")[1]).toBe(`test-e2e-f35-lokal-${sfx}`));
      expect(urls.map((u) => new URL(u).pathname.split("/")[2]).sort()).toEqual(before.map((r) => r.token).sort());
      expect(await page.getByTestId("table-qr-img").first().getAttribute("src")).toMatch(/^data:image\/svg\+xml/);

      // AS-086: promjena naziva i cijena/menija ne mijenja adresu
      await page.getByRole("button", { name: "Preimenuj Sto 2" }).click();
      await page.getByLabel("Naziv stola").fill("Terasa");
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      await expect(page.getByTestId("table-row").filter({ hasText: "Terasa" })).toBeVisible({ timeout: 30_000 });
      const cat = await admin.from("categories").insert({ venue_id: vid, name: "test-e2e-f35 kat" }).select("id").single();
      if (cat.data) await admin.from("products").insert({ venue_id: vid, category_id: cat.data.id, name: "test-e2e-f35 p", price: 5 });
      await admin.from("products").update({ price: 9 }).eq("venue_id", vid);
      await page.reload();
      await expect(page.getByTestId("table-qr")).toHaveCount(3);
      const after = await tokens();
      expect(after.map((r) => r.token)).toEqual(before.map((r) => r.token));
      const urls2 = await page.getByTestId("table-qr-url").allTextContents();
      expect(urls2.sort()).toEqual(urls.sort());

      // AS-096: nijedan spoljni zahtjev za QR
      expect(external).toEqual([]);
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const id of venueIds) await step(admin.from("products").delete().eq("venue_id", id));
        for (const id of venueIds) await step(admin.from("categories").delete().eq("venue_id", id));
        for (const id of venueIds) await step(admin.from("tables").delete().eq("venue_id", id));
        for (const id of userIds) await step(admin.from("profiles").delete().eq("id", id));
        for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
        for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
