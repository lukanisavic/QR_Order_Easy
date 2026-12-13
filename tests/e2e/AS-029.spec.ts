import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

loadEnvConfig(process.cwd());

test.describe("F014 ekran na čekanju", () => {
  test("test_AS_029_registered_owner_sees_pending_screen_and_AS_045_rejected_sees_not_approved", async ({ page }, info) => {
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const email = `test-e2e-f14-${sfx}@example.invalid`;
    const venueName = `test-e2e-f14 ${sfx}`;
    await page.goto("/registracija");
    await page.getByLabel("Korisničko ime").fill(`test.f14.${sfx}`);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Lozinka").fill("Lozinka-123");
    await page.getByLabel("Naziv lokala").fill(venueName);
    await page.getByRole("button", { name: "Registruj se" }).click();
    await expect(page).toHaveURL(/\/na-cekanju$/, { timeout: 30_000 });
    await expect(page.getByRole("heading")).toContainText("čeka odobrenje");
    await expect(page.getByRole("button", { name: "Odjavi se" })).toBeVisible();

    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });
    await admin.from("venues").update({ status: "rejected" }).eq("name", venueName);
    await page.reload();
    await expect(page.getByRole("heading")).toContainText("Zahtjev nije odobren");

    await page.getByRole("button", { name: "Odjavi se" }).click();
    await expect(page).toHaveURL(/\/$/);

    await admin.from("venues").delete().eq("name", venueName);
    const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const u = data.users.find((x) => x.email === email);
    if (u) await admin.auth.admin.deleteUser(u.id);
  });
});
