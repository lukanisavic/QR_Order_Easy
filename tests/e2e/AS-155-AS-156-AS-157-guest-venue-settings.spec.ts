import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, suffix, tableToken } from "../helpers/guest-e2e";
import { openCategory } from "../helpers/open-category";
import { collectCleanup } from "../helpers/loud-cleanup";

// F203: 16x16, ne 1x1: logo ide kroz next/image (srcset 1x/2x), a sliku od 1 px s 2x preglednik prijavljuje širine 0.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFElEQVR4nGNoIBEwjGoY1TB8NQAAJYSAEGy7FvQAAAAASUVORK5CYII=", "base64");

/** F065: vlasnik u panelu mijenja naziv, boju i logo; meni gosta to odmah prikazuje, a drugi lokal ostaje netaknut. */
test("test_AS_155_AS_156_AS_157_owner_sets_name_colour_logo_and_guest_menu_uses_them", async ({ browser }, info) => {
  test.setTimeout(300_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const ownerCtx = await browser.newContext(info.project.name === "pixel-7" ? { viewport: { width: 375, height: 800 } } : {});
  const guestCtx = await browser.newContext();
  try {
    const vid = await fx.venue("A");
    const other = await fx.venue("B");
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 });
    const token = await tableToken(admin, vid, 2);
    const email = await fx.user("own", "owner", vid);
    const otherBefore = (await admin.from("venues").select("name, logo_url, brand_color").eq("id", other).single()).data;

    const owner = await ownerCtx.newPage();
    await login(owner, email);
    await expect(owner).toHaveURL(/\/panel$/, { timeout: 30_000 });
    await owner.goto("/panel/podesavanja");
    await expect(owner.getByTestId("venue-settings-form")).toBeVisible({ timeout: 30_000 });

    const newName = `test-e2e-f065 Novi ${fx.sfx}`;
    await owner.getByLabel("Naziv lokala").fill(newName);
    await owner.getByTestId("palette-2563eb").click();
    await owner.getByRole("button", { name: "Sačuvaj" }).click();
    await expect(owner.getByText("Podešavanja su sačuvana.")).toBeVisible({ timeout: 30_000 });
    await owner.locator("#venue-logo").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
    await expect(owner.getByTestId("logo-current")).toBeVisible({ timeout: 30_000 });

    const row = (await admin.from("venues").select("name, logo_url, brand_color").eq("id", vid).single()).data!;
    expect(row.name).toBe(newName);
    expect(row.brand_color).toBe("#2563eb");
    expect(row.logo_url).toMatch(new RegExp(`^${vid}/logo/[0-9a-f-]{36}\\.(jpg|png|webp)$`));
    expect((await admin.from("venues").select("name, logo_url, brand_color").eq("id", other).single()).data).toEqual(otherBefore);

    const guest = await guestCtx.newPage();
    await guest.goto(`/m/${token}`);
    await expect(guest.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await expect(guest.getByTestId("venue-name")).toHaveText(newName);
    // F203: logo ide kroz next/image; original je u parametru url
    const logoUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/venue-images/${row.logo_url}`;
    await expect.poll(async () => new URL((await guest.getByTestId("venue-logo").getAttribute("src"))!, guest.url()).searchParams.get("url")).toBe(logoUrl);
    await openCategory(guest);
    // F216: boja lokala je na istaknutoj ikonici Korpe u donjoj traci
    const cart = guest.getByTestId("cart-pill");
    await expect(cart).toHaveCSS("background-color", "rgb(37, 99, 235)");
    await expect(cart).toHaveCSS("color", "rgb(255, 255, 255)");
  } finally {
    expect.soft(await collectCleanup(async (step) => {
      for (const v of fx.venueIds) {
        const l = await step(admin.storage.from("venue-images").list(`${v}/logo`));
        if (l.data?.length) await step(admin.storage.from("venue-images").remove(l.data.map((o) => `${v}/logo/${o.name}`)));
      }
      await ownerCtx.close();
      await guestCtx.close();
      await fx.cleanup();
    }), "čišćenje test podataka").toEqual([]);
  }
});
