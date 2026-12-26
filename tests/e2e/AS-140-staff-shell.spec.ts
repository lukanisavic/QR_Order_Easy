import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

const VIEWPORTS = [
  { name: "telefon", width: 375, height: 667 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "racunar", width: 1280, height: 800 },
] as const;
const OWNER_PATHS = ["/panel", "/panel/proizvodi", "/panel/kategorije", "/panel/stolovi", "/panel/zaposleni", "/panel/statistika", "/panel/podesavanja"];

test("test_AS_140_AS_038_staff_shell_usable_on_all_screens_and_owner_pages_closed", async ({ browser }, info) => {
  test.setTimeout(300_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
  let userId: string | null = null;
  let venueId: string | null = null;
  const ctx = await browser.newContext();
  try {
    const v = await admin.from("venues").insert({ name: `test-e2e-f051 ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
    venueId = v.data!.id as string;
    const email = `test-e2e-f051-${sfx}@example.invalid`;
    const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
    userId = c.data.user!.id;
    await admin.from("profiles").insert({ id: userId, role: "staff", username: `test.e051.${sfx}`.slice(0, 30), venue_id: venueId, display_name: "f051" });

    const p = await ctx.newPage();
    await p.goto("/prijava");
    await p.getByLabel("Korisničko ime ili email").fill(email);
    await p.getByLabel("Lozinka").fill(PASSWORD);
    await p.getByRole("button", { name: "Prijavi se" }).click();
    await expect(p).toHaveURL(/\/osoblje$/, { timeout: 30_000 });

    for (const vp of VIEWPORTS) {
      await p.setViewportSize({ width: vp.width, height: vp.height });
      for (const [tab, href] of [["Aktivne", "/osoblje"], ["Stolovi", "/osoblje/stolovi"], ["Istorija", "/osoblje/istorija"], ["Proizvodi", "/osoblje/proizvodi"]] as const) {
        await p.goto(href);
        const link = p.getByTestId("staff-nav").getByRole("link", { name: tab });
        await expect(link, `${vp.name} ${tab}`).toHaveAttribute("aria-current", "page");
        const box = await link.boundingBox();
        expect(box!.height, `${vp.name} ${tab} visina`).toBeGreaterThanOrEqual(44);
        const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${vp.name} ${href} vodoravno prelijevanje`).toBeLessThanOrEqual(0);
        // F168: „Moj nalog“ cijeli stane u prozor (nije odsječen desno)
        const acc = await p.getByTestId("staff-nav").getByRole("link", { name: "Moj nalog" }).boundingBox();
        expect(acc!.x + acc!.width, `${vp.name} ${href} Moj nalog odsječen`).toBeLessThanOrEqual(vp.width);
      }
      if (vp.name === "telefon") await p.screenshot({ path: "test-results/f051-staff-shell-telefon.png" });
    }
    // klik na tab stvarno navigira
    await p.goto("/osoblje");
    await p.getByTestId("staff-nav").getByRole("link", { name: "Istorija" }).click();
    await expect(p).toHaveURL(/\/osoblje\/istorija$/);

    // AS-038: stranice vlasnika nisu otvorive
    for (const path of OWNER_PATHS) {
      await p.goto(path);
      await expect(p, path).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    }
  } finally {
    await ctx.close();
    expect.soft(await collectCleanup(async (step) => {
      if (userId) await step(admin.from("profiles").delete().eq("id", userId));
      if (userId) await step(admin.auth.admin.deleteUser(userId));
      if (venueId) await step(admin.from("venues").delete().eq("id", venueId));
    }), "čišćenje test podataka").toEqual([]);
  }
});
