/**
 * E2e tests for guest menu branding.
 *
 * AS-098: Meni gosta prikazuje logo i glavnu boju lokala.
 *
 * Tests:
 * - Guest menu shows brand colour CSS variable when venue has brand_color set.
 * - Guest menu shows logo img when venue has logo_url set.
 * - Guest menu hides logo img and accent bar when venue has no logo/colour.
 * - Other venue's branding does NOT appear on this venue's menu page.
 */
import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";

loadEnvConfig(process.cwd());

test.describe("F041 guest branding /m/[token]", () => {
  // ── AS-098: brand colour CSS variable is applied ──────────────────────

  test("test_AS_098_brand_color_css_variable_applied_on_page", async ({ page }, info) => {
    test.setTimeout(120_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");

    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false } },
    );
    const venueIds: string[] = [];
    try {
      const vr = await admin
        .from("venues")
        .insert({
          name: `test-e2e-f041-brand ${sfx}`,
          status: "trial",
          trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString(),
          brand_color: "#ff6600",
        })
        .select("id")
        .single();
      const vid = vr.data!.id as string;
      venueIds.push(vid);

      const cr = await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single();
      await admin.from("products").insert({ venue_id: vid, category_id: cr.data!.id as string, name: "Sok", price: 2.0 });
      const tr = await admin.from("tables").insert({ venue_id: vid, name: "Sto 1", number: 1 }).select("token").single();
      const token = tr.data!.token as string;

      await page.context().clearCookies();
      await page.goto(`/m/${token}`);
      await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 15_000 });

      // The --brand-color CSS variable must be set on [data-testid="guest-menu"]
      const cssVar = await page.evaluate(() => {
        const el = document.querySelector('[data-testid="guest-menu"]') as HTMLElement | null;
        if (!el) return null;
        return el.style.getPropertyValue("--brand-color").trim();
      });
      expect(cssVar).toBe("#ff6600");

      // F216: boja lokala je na natpisu kategorije i na korpi u donjoj traci
      await expect(page.getByTestId("category-name")).toHaveCSS("background-color", "rgb(255, 102, 0)");
      await expect(page.getByTestId("cart-pill")).toHaveCSS("background-color", "rgb(255, 102, 0)");
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const vid of venueIds) {
          await step(admin.from("tables").delete().eq("venue_id", vid));
          await step(admin.from("products").delete().eq("venue_id", vid));
          await step(admin.from("categories").delete().eq("venue_id", vid));
          await step(admin.from("venues").delete().eq("id", vid));
        }
      }), "čišćenje test podataka").toEqual([]);
    }
  });

  // ── AS-098: logo img shown when venue has logo_url ────────────────────

  test("test_AS_098_logo_img_shown_when_venue_has_logo_url", async ({ page }, info) => {
    test.setTimeout(120_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");

    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false } },
    );
    const venueIds: string[] = [];
    // F174: logo_url je putanja u venue-images, javni URL gradi aplikacija.
    // F200: objekat mora postojati; slika koja se ne učita uklanja se sa menija (i kad pukne prije hydration-a).
    // F203: 16x16, ne 1x1: logo ide kroz next/image (srcset 1x/2x), a sliku od 1 px s 2x preglednik prijavljuje širine 0.
    const logoPng = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFElEQVR4nGNoIBEwjGoY1TB8NQAAJYSAEGy7FvQAAAAASUVORK5CYII=", "base64");
    const vidNew = crypto.randomUUID();
    const testLogoPath = `${vidNew}/logo/${crypto.randomUUID()}.png`;
    const testLogoUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/venue-images/${testLogoPath}`;
    try {
      const up = await admin.storage.from("venue-images").upload(testLogoPath, logoPng, { contentType: "image/png" });
      expect(up.error).toBeNull();
      const vr = await admin
        .from("venues")
        .insert({
          id: vidNew,
          name: `test-e2e-f041-logo ${sfx}`,
          status: "trial",
          trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString(),
          logo_url: testLogoPath,
        })
        .select("id")
        .single();
      const vid = vr.data!.id as string;
      venueIds.push(vid);

      const cr = await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single();
      await admin.from("products").insert({ venue_id: vid, category_id: cr.data!.id as string, name: "Sok", price: 2.0 });
      const tr = await admin.from("tables").insert({ venue_id: vid, name: "Sto 1", number: 1 }).select("token").single();
      const token = tr.data!.token as string;

      await page.context().clearCookies();
      await page.goto(`/m/${token}`);
      await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 15_000 });

      // Logo img element must be present and have the correct src
      const logo = page.getByTestId("venue-logo");
      await expect(logo).toBeAttached();
      // F203: logo ide kroz next/image; original je u parametru url (src je poslije mount-a relativan ili apsolutan)
      await expect.poll(async () => new URL((await logo.getAttribute("src"))!, page.url()).searchParams.get("url")).toBe(testLogoUrl);
      await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        await step(admin.storage.from("venue-images").remove([testLogoPath]));
        for (const vid of venueIds) {
          await step(admin.from("tables").delete().eq("venue_id", vid));
          await step(admin.from("products").delete().eq("venue_id", vid));
          await step(admin.from("categories").delete().eq("venue_id", vid));
          await step(admin.from("venues").delete().eq("id", vid));
        }
      }), "čišćenje test podataka").toEqual([]);
    }
  });

  // ── AS-098: no logo, no accent bar when venue has neither ────────────

  test("test_AS_098_no_logo_no_accent_bar_when_venue_has_no_branding", async ({ page }, info) => {
    test.setTimeout(120_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");

    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false } },
    );
    const venueIds: string[] = [];
    try {
      const vr = await admin
        .from("venues")
        .insert({
          name: `test-e2e-f041-nobranding ${sfx}`,
          status: "trial",
          trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString(),
          // logo_url and brand_color intentionally omitted (null by default)
        })
        .select("id")
        .single();
      const vid = vr.data!.id as string;
      venueIds.push(vid);

      const cr = await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single();
      await admin.from("products").insert({ venue_id: vid, category_id: cr.data!.id as string, name: "Sok", price: 2.0 });
      const tr = await admin.from("tables").insert({ venue_id: vid, name: "Sto 1", number: 1 }).select("token").single();
      const token = tr.data!.token as string;

      await page.context().clearCookies();
      await page.goto(`/m/${token}`);
      await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 15_000 });

      // Bez brendiranja: zamjenski znak umjesto logoa i podrazumijevana narandžasta
      await expect(page.getByTestId("venue-logo")).not.toBeVisible();
      await expect(page.getByTestId("venue-logo-fallback")).toBeVisible();
      await expect(page.getByTestId("category-name")).toHaveCSS("background-color", "rgb(242, 165, 52)");

      // But venue name and table name still show
      await expect(page.getByTestId("venue-name")).toContainText(`test-e2e-f041-nobranding ${sfx}`);
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const vid of venueIds) {
          await step(admin.from("tables").delete().eq("venue_id", vid));
          await step(admin.from("products").delete().eq("venue_id", vid));
          await step(admin.from("categories").delete().eq("venue_id", vid));
          await step(admin.from("venues").delete().eq("id", vid));
        }
      }), "čišćenje test podataka").toEqual([]);
    }
  });

  // ── Side-effect: other venue's branding does NOT appear ───────────────

  test("test_AS_098_other_venue_branding_not_shown", async ({ page }, info) => {
    test.setTimeout(120_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");

    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false } },
    );
    const venueIds: string[] = [];
    try {
      // Venue A: has brand colour #aa0000
      const vrA = await admin
        .from("venues")
        .insert({
          name: `test-e2e-f041-sideA ${sfx}`,
          status: "trial",
          trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString(),
          brand_color: "#aa0000",
        })
        .select("id")
        .single();
      const vidA = vrA.data!.id as string;
      venueIds.push(vidA);

      // Venue B: has brand colour #0000bb
      const vrB = await admin
        .from("venues")
        .insert({
          name: `test-e2e-f041-sideB ${sfx}`,
          status: "trial",
          trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString(),
          brand_color: "#0000bb",
        })
        .select("id")
        .single();
      const vidB = vrB.data!.id as string;
      venueIds.push(vidB);

      for (const [vid, label] of [[vidA, "PićaA"], [vidB, "PićaB"]] as [string, string][]) {
        const cr = await admin.from("categories").insert({ venue_id: vid, name: label, position: 1 }).select("id").single();
        await admin.from("products").insert({ venue_id: vid, category_id: cr.data!.id as string, name: `Sok ${label}`, price: 2.0 });
        await admin.from("tables").insert({ venue_id: vid, name: "Sto 1", number: 1 });
      }

      const trA = await admin.from("tables").select("token").eq("venue_id", vidA).single();
      const tokenA = trA.data!.token as string;

      await page.context().clearCookies();
      await page.goto(`/m/${tokenA}`);
      await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 15_000 });

      // Venue A's CSS variable is #aa0000, NOT Venue B's #0000bb
      const cssVar = await page.evaluate(() => {
        const el = document.querySelector('[data-testid="guest-menu"]') as HTMLElement | null;
        return el?.style.getPropertyValue("--brand-color").trim() ?? null;
      });
      expect(cssVar).toBe("#aa0000");
      expect(cssVar).not.toBe("#0000bb");
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const vid of venueIds) {
          await step(admin.from("tables").delete().eq("venue_id", vid));
          await step(admin.from("products").delete().eq("venue_id", vid));
          await step(admin.from("categories").delete().eq("venue_id", vid));
          await step(admin.from("venues").delete().eq("id", vid));
        }
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
