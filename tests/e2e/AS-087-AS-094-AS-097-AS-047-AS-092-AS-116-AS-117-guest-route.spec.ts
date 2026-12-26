/**
 * E2e tests for guest route /m/[token].
 *
 * AS-087: Valid QR token → shows venue menu + table name.
 * AS-094: Non-existent token → shows "QR kod nije pronađen".
 * AS-097: Guest opens menu in browser without account or install.
 * AS-047: Disabled venue → shows "Poručivanje trenutno nije dostupno".
 * AS-092: Inactive QR code → shows "QR kod nije aktivan".
 * AS-116: All interface text is Serbian.
 * AS-117: No language switcher visible.
 */
import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { openCategory } from "../helpers/open-category";
import en from "../../messages/en.json";
import sr from "../../messages/sr.json";
import { collectCleanup } from "../helpers/loud-cleanup";

loadEnvConfig(process.cwd());

test.describe("F040 guest route /m/[token]", () => {
  // ── AS-094: Non-existent token ────────────────────────────────────────

  test("test_AS_094_nonexistent_token_shows_not_found_page", async ({ page }) => {
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");

    await page.goto("/m/token-koji-ne-postoji-abc123xyz");
    await expect(page.getByTestId("guest-not-found")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("heading")).toContainText("QR kod nije pronađen");
  });

  // ── AS-087 + AS-097: Valid token shows menu ───────────────────────────

  test("test_AS_087_AS_097_valid_token_shows_menu_with_venue_and_table_name", async ({ page }, info) => {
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
        .insert({ name: `test-e2e-f040 Lokal ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() })
        .select("id")
        .single();
      const vid = vr.data!.id as string;
      venueIds.push(vid);

      const cr = await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single();
      await admin.from("products").insert({ venue_id: vid, category_id: cr.data!.id as string, name: "Sok narančada", price: 2.5 });
      const tr = await admin.from("tables").insert({ venue_id: vid, name: "Sto 1", number: 1 }).select("token").single();
      const token = tr.data!.token as string;

      // AS-097: open in browser without account (no login)
      await page.context().clearCookies();
      await page.goto(`/m/${token}`);
      await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 15_000 });

      // AS-087: venue name shown
      await expect(page.getByTestId("venue-name")).toContainText(`test-e2e-f040 Lokal ${sfx}`);
      // AS-087: table name shown
      await expect(page.getByTestId("table-name")).toContainText("Sto 1");
      // Categories + products visible
      await expect(page.getByTestId("guest-category")).toHaveCount(1);
      await expect(page.getByTestId("guest-product")).toHaveCount(0); // F149: proizvodi tek poslije klika
      await openCategory(page);
      await expect(page.getByTestId("guest-product")).toHaveCount(1);
      await expect(page.getByTestId("product-name")).toContainText("Sok narančada");
      await expect(page.getByTestId("product-price")).toContainText("2,50 €");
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

  // ── AS-092: Inactive table ────────────────────────────────────────────

  test("test_AS_092_inactive_table_shows_code_inactive_message", async ({ page }, info) => {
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
        .insert({ name: `test-e2e-f040-inactive ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() })
        .select("id")
        .single();
      const vid = vr.data!.id as string;
      venueIds.push(vid);

      const cr = await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single();
      await admin.from("products").insert({ venue_id: vid, category_id: cr.data!.id as string, name: "Sok", price: 2.5 });
      const tr = await admin.from("tables").insert({ venue_id: vid, name: "Sto 1", number: 1, is_active: false }).select("token").single();
      const token = tr.data!.token as string;

      await page.context().clearCookies();
      await page.goto(`/m/${token}`);
      await expect(page.getByTestId("guest-inactive")).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole("heading")).toContainText("QR kod nije aktivan");
      await expect(page.getByTestId("guest-menu")).not.toBeVisible();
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

  // ── AS-047: Disabled venue ────────────────────────────────────────────

  test("test_AS_047_disabled_venue_shows_ordering_unavailable_message", async ({ page }, info) => {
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
        .insert({ name: `test-e2e-f040-disabled ${sfx}`, status: "disabled" })
        .select("id")
        .single();
      const vid = vr.data!.id as string;
      venueIds.push(vid);

      await admin.from("tables").insert({ venue_id: vid, name: "Sto 1", number: 1 });
      const tr = await admin.from("tables").select("token").eq("venue_id", vid).single();
      const token = tr.data!.token as string;

      await page.context().clearCookies();
      await page.goto(`/m/${token}`);
      await expect(page.getByTestId("guest-disabled")).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole("heading")).toContainText("Poručivanje trenutno nije dostupno");
      await expect(page.getByTestId("guest-menu")).not.toBeVisible();
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const vid of venueIds) {
          await step(admin.from("tables").delete().eq("venue_id", vid));
          await step(admin.from("venues").delete().eq("id", vid));
        }
      }), "čišćenje test podataka").toEqual([]);
    }
  });

  // ── AS-116 + AS-117: Serbian only, no language switcher ──────────────

  test("test_AS_116_AS_117_menu_text_is_serbian_ignoring_next_locale_cookie_and_no_language_switcher", async ({ page }, info) => {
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
        .insert({ name: `test-e2e-f040-lang ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() })
        .select("id")
        .single();
      const vid = vr.data!.id as string;
      venueIds.push(vid);

      const cr = await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single();
      await admin.from("products").insert({ venue_id: vid, category_id: cr.data!.id as string, name: "Sok", price: 2.5 });
      const tr = await admin.from("tables").insert({ venue_id: vid, name: "Sto 1", number: 1 }).select("token").single();
      const token = tr.data!.token as string;

      // Set NEXT_LOCALE to English — the guest menu must still be Serbian (AS-116)
      await page.context().addCookies([
        { name: "NEXT_LOCALE", value: "en", domain: "localhost", path: "/" },
      ]);

      await page.goto(`/m/${token}`);
      await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 15_000 });

      // AS-116: table label is in Serbian ("Sto"), not English ("Table")
      await expect(page.getByTestId("table-name")).toContainText("Sto");

      // F155: html lang je srpski i sa engleskim kolačićem
      await expect(page.locator("html")).toHaveAttribute("lang", /^sr/);
      // F155: nijedan tekst iz en.json koji se razlikuje od srpskog nije na stranici (ni u skrivenom tekstu)
      const labels = await page.evaluate(() => Array.from(document.querySelectorAll("[aria-label],[title],[alt],[placeholder]")).flatMap((el) => ["aria-label", "title", "alt", "placeholder"].map((a) => el.getAttribute(a) ?? "")));
      const bodyText = (await page.locator("body").innerText()) + " " + labels.join(" ");
      const enm = en.GuestMenu as Record<string, string>;
      const srm = sr.GuestMenu as Record<string, string>;
      const english = Object.keys(enm).filter((k) => enm[k] !== srm[k] && enm[k].length > 3 && !srm[k].includes(enm[k]) && !enm[k].includes(srm[k])).map((k) => enm[k]);
      expect(english.length).toBeGreaterThan(20);
      for (const e of english) expect(bodyText, `engleski tekst na meniju: ${e}`).not.toContain(e);
      // F155: oznaka oblasti sa obavještenjima je na srpskom
      await expect(page.locator('section[aria-label^="Obavještenja"]')).toHaveCount(1);

      // AS-117: no locale switcher button visible anywhere on the page
      const switcherButton = page.getByRole("button", { name: /srpski|english|jezik|language/i });
      await expect(switcherButton).not.toBeVisible();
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

  test("test_AS_116_unknown_path_under_guest_route_is_serbian_404_even_with_english_cookie", async ({ page }) => {
    await page.context().addCookies([{ name: "NEXT_LOCALE", value: "en", domain: "localhost", path: "/" }]);
    const res = await page.goto("/m/neki-token/nepostojeca/stranica");
    expect(res?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", /^sr/);
    await expect(page.getByRole("heading", { name: sr.NotFound.title })).toBeVisible();
    await expect(page.getByText(en.NotFound.title)).toHaveCount(0);
  });

  // ── Side-effect check: other venues unaffected ────────────────────────

  test("test_AS_060_guest_cannot_see_other_venues_menu_via_guest_route", async ({ page }, info) => {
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
      const vr1 = await admin.from("venues").insert({ name: `test-e2e-f040-sideA ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
      const vr2 = await admin.from("venues").insert({ name: `test-e2e-f040-sideB ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
      const vid1 = vr1.data!.id as string;
      const vid2 = vr2.data!.id as string;
      venueIds.push(vid1, vid2);

      const cr1 = await admin.from("categories").insert({ venue_id: vid1, name: "PićaA", position: 1 }).select("id").single();
      await admin.from("products").insert({ venue_id: vid1, category_id: cr1.data!.id as string, name: "Sok A", price: 2.5 });
      await admin.from("tables").insert({ venue_id: vid1, name: "Sto 1", number: 1 });
      const tr1 = await admin.from("tables").select("token").eq("venue_id", vid1).single();

      const cr2 = await admin.from("categories").insert({ venue_id: vid2, name: "PićaB", position: 1 }).select("id").single();
      await admin.from("products").insert({ venue_id: vid2, category_id: cr2.data!.id as string, name: "Sok B", price: 3.0 });
      await admin.from("tables").insert({ venue_id: vid2, name: "Sto 1", number: 1 });

      await page.context().clearCookies();
      await page.goto(`/m/${tr1.data!.token as string}`);
      await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId("venue-name")).toContainText("sideA");
      await expect(page.getByTestId("venue-name")).not.toContainText("sideB");
      await expect(page.getByText("Sok B")).not.toBeVisible();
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
