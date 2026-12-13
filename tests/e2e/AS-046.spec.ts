import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

loadEnvConfig(process.cwd());

test.describe("F023 isključivanje, uključivanje i plaćen status", () => {
  test("test_AS_046_048_049_admin_disables_enables_and_marks_paid", async ({ page }, info) => {
    test.setTimeout(240_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    const name = `test-e2e-f23 Plan ${sfx}`;
    const otherName = `test-e2e-f23 Drugi ${sfx}`;
    const userIds: string[] = [];
    const venueIds: string[] = [];
    try {
      const mkV = async (n: string) => {
        const r = await admin.from("venues").insert({ name: n, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
        venueIds.push(r.data!.id as string);
        return r.data!.id as string;
      };
      const vid = await mkV(name);
      const otherId = await mkV(otherName);
      const cat = await admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single();
      const tbl = await admin.from("tables").insert({ venue_id: vid, name: "Sto 1", number: 1 }).select("id, token").single();
      const email = `test-e2e-f23-sup-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: "Lozinka-123", email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "superadmin", username: `test.e23.${sfx}`.slice(0, 30), venue_id: null, display_name: "sup" });

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill("Lozinka-123");
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });
      const card = (n: string) => page.getByTestId("venue-card").filter({ hasText: n });
      const row = async (id: string) => (await admin.from("venues").select("status, paid_until").eq("id", id).single()).data!;

      // AS-046: isključi (otkaži ne mijenja ništa)
      await card(name).getByRole("button", { name: "Isključi" }).click();
      await page.getByRole("button", { name: "Otkaži" }).click();
      expect((await row(vid)).status).toBe("trial");
      await card(name).getByRole("button", { name: "Isključi" }).click();
      await page.getByRole("button", { name: "Da, isključi" }).click();
      await expect(card(name).getByTestId("venue-status")).toHaveText("Isključen", { timeout: 30_000 });
      expect((await row(vid)).status).toBe("disabled");
      // podaci sačuvani
      expect((await admin.from("categories").select("id").eq("venue_id", vid)).data).toHaveLength(1);
      expect((await admin.from("tables").select("token").eq("id", tbl.data!.id).single()).data!.token).toBe(tbl.data!.token);

      // AS-048: ponovo uključi; isti QR token i podaci rade
      await card(name).getByRole("button", { name: "Uključi" }).click();
      await expect(card(name).getByTestId("venue-status")).toHaveText("Proba", { timeout: 30_000 });
      expect((await row(vid)).status).toBe("trial");
      expect((await admin.from("categories").select("id").eq("id", cat.data!.id)).data).toHaveLength(1);
      expect((await admin.from("tables").select("token").eq("id", tbl.data!.id).single()).data!.token).toBe(tbl.data!.token);

      // AS-049: Aktivan (plaćen) sa datumom, prikazano na kartici
      await card(name).getByRole("button", { name: "Aktivan (plaćen)" }).click();
      await page.getByLabel("Plaćeno do (datum)").fill("2030-03-31");
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      await expect(card(name).getByTestId("venue-status")).toHaveText("Aktivan (plaćen)", { timeout: 30_000 });
      await expect(card(name).getByTestId("venue-paid-until")).toContainText("2030");
      const paid = await row(vid);
      expect(paid.status).toBe("active");
      expect(paid.paid_until).toBe("2030-03-31");

      // nuspojava: drugi lokal netaknut
      expect((await row(otherId)).status).toBe("trial");
    } finally {
      for (const id of userIds) await admin.from("profiles").delete().eq("id", id);
      for (const id of userIds) await admin.auth.admin.deleteUser(id);
      for (const id of venueIds) await admin.from("venues").delete().eq("id", id);
    }
  });
});
