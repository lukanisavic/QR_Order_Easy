import { mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { adminClient, Fixture, login, PASSWORD } from "../helpers/guest-e2e";
import { uniqueSuffix } from "../helpers/live-fixtures";
import { openCategory } from "../helpers/open-category";

/**
 * F088: cijeli admin tok kroz browser, sa tri konteksta (vlasnik, privremeni superadmin, gost):
 *  vlasnik se registruje kroz formu -> čeka -> superadmin odobri (AS-043) -> superadmin isključi lokal, gost vidi poruku i ne može
 *  poslati porudžbinu (AS-047) -> ponovo uključi (isti token, isti meni) -> vlasnik deaktivira QR stola, gost vidi poruku (AS-092).
 * Test sam pravi i briše svoje podatke (superadmin je privremen i test-e-mail; pravi superadmin i demo lokal se ne diraju).
 * Registracija ne šalje email (nalog se pravi sa potvrđenim emailom, bez Resend-a).
 */
const ORDER_UNAVAILABLE = "Poručivanje trenutno nije dostupno";

/** Čišćenje koje glasno pada: poslije brisanja provjeri da ništa nije ostalo. */
async function strictCleanup(fx: Fixture): Promise<void> {
  await fx.cleanup();
  const left: string[] = [];
  if (fx.venueIds.length) {
    const v = await fx.admin.from("venues").select("id").in("id", fx.venueIds);
    if (v.error) throw new Error(`cleanup provjera lokala: ${v.error.message}`);
    left.push(...(v.data ?? []).map((r) => `venue ${r.id}`));
  }
  if (fx.userIds.length) {
    const p = await fx.admin.from("profiles").select("id").in("id", fx.userIds);
    if (p.error) throw new Error(`cleanup provjera profila: ${p.error.message}`);
    left.push(...(p.data ?? []).map((r) => `profile ${r.id}`));
    for (const id of fx.userIds) {
      const u = await fx.admin.auth.admin.getUserById(id);
      if (u.data?.user) left.push(`auth user ${id}`);
    }
  }
  if (left.length) throw new Error(`Čišćenje nije uspjelo, ostalo: ${left.join(", ")}`);
}

async function register(page: Page, f: { username: string; email: string; password: string; venueName: string }) {
  await page.goto("/registracija");
  await page.getByLabel("Korisničko ime").fill(f.username);
  await page.getByLabel("Email", { exact: true }).fill(f.email);
  await page.getByLabel("Lozinka").fill(f.password);
  await page.getByLabel("Naziv lokala").fill(f.venueName);
  await page.getByRole("button", { name: "Registruj se" }).click();
}

test("test_AS_043_AS_047_AS_092_register_approve_disable_enable_deactivate_qr", async ({ page, browser }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const sfx = uniqueSuffix();
  const fx = new Fixture(admin, sfx);
  const ownerCtx = await browser.newContext();
  const supCtx = await browser.newContext();
  try {
    const supEmail = await fx.user("sup088", "superadmin", null); // privremeni superadmin (test e-mail)
    const venueName = `test-e2e-f088 Registracija ${sfx}`;
    const ownerEmail = `test-e2e-f088-own-${sfx}@example.invalid`;
    const username = `test.f088.${sfx}`.slice(0, 30);

    // drugi lokal na čekanju: ne smije biti pogođen odobravanjem/isključivanjem
    const other = await admin.from("venues").insert({ name: `test-e2e-f088 Drugi ${sfx}`, status: "pending" }).select("id").single();
    expect(other.error).toBeNull();
    fx.venueIds.push(other.data!.id as string);

    // 1) registracija kroz formu -> na čekanju
    const owner = await ownerCtx.newPage();
    await register(owner, { username, email: ownerEmail, password: PASSWORD, venueName });
    await expect(owner).toHaveURL(/\/na-cekanju/, { timeout: 30_000 });
    await expect(owner.getByRole("heading", { name: "Vaš lokal čeka odobrenje" })).toBeVisible();
    const prof = await admin.from("profiles").select("id, venue_id, role").eq("username", username).single();
    expect(prof.error).toBeNull();
    expect(prof.data!.role).toBe("owner");
    fx.userIds.push(prof.data!.id as string);
    const vid = prof.data!.venue_id as string;
    fx.venueIds.push(vid);
    expect((await admin.from("venues").select("status").eq("id", vid).single()).data!.status).toBe("pending");
    // zabranjen pristup: neodobren vlasnik ne ulazi u panel
    await owner.goto("/panel");
    await expect(owner).toHaveURL(/\/na-cekanju/, { timeout: 30_000 });

    // minimalni podaci lokala (meni i dva stola)
    const cat = await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single();
    expect(cat.error).toBeNull();
    expect((await admin.from("products").insert({ venue_id: vid, category_id: cat.data!.id, name: "Espresso", price: 1.5 })).error).toBeNull();
    const tbls = await admin.from("tables").insert([{ venue_id: vid, number: 1, name: "Sto 1" }, { venue_id: vid, number: 2, name: "Sto 2" }]).select("token, number");
    expect(tbls.error).toBeNull();
    const token1 = tbls.data!.find((t) => t.number === 1)!.token as string;
    const token2 = tbls.data!.find((t) => t.number === 2)!.token as string;

    // 2) AS-043: superadmin odobri, vlasnik dobija panel
    const sup = await supCtx.newPage();
    await login(sup, supEmail);
    await expect(sup).toHaveURL(/\/admin$/, { timeout: 30_000 });
    const card = sup.getByTestId("venue-card").filter({ hasText: venueName });
    await card.getByRole("button", { name: "Odobri" }).click();
    await expect(card.getByTestId("venue-status")).toHaveText("Proba", { timeout: 30_000 });
    await owner.goto("/panel");
    await expect(owner).toHaveURL(/\/panel$/, { timeout: 30_000 });
    expect((await admin.from("venues").select("status").eq("id", other.data!.id).single()).data!.status).toBe("pending");
    // vlasnik nije superadmin: /admin ga vraća na panel
    await owner.goto("/admin");
    await expect(owner).toHaveURL(/\/panel/, { timeout: 30_000 });

    // gost (bez naloga): meni radi; stavlja Espresso u korpu prije isključivanja
    await page.goto(`/m/${token1}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("venue-name")).toContainText(venueName);
    await openCategory(page);
    await page.locator('[data-testid="guest-product"]', { hasText: "Espresso" }).getByTestId("product-add").click();
    await expect(page.getByTestId("cart-count")).toHaveText("1");
    await page.getByTestId("cart-button").click();

    // 3) AS-047: superadmin isključi; gost ne može poslati, a svjež otvor prikazuje poruku bez menija
    await card.getByRole("button", { name: "Isključi" }).click();
    await sup.getByRole("button", { name: "Da, isključi" }).click();
    await expect(card.getByTestId("venue-status")).toHaveText("Isključen", { timeout: 30_000 });
    await page.getByTestId("order-submit").click();
    await expect(page.getByTestId("order-error")).toContainText(ORDER_UNAVAILABLE, { timeout: 30_000 });
    expect((await admin.from("orders").select("id").eq("venue_id", vid)).data).toEqual([]);
    const guest2 = await (await browser.newContext()).newPage();
    try {
      await guest2.goto(`/m/${token1}`);
      await expect(guest2.getByTestId("guest-disabled")).toContainText(ORDER_UNAVAILABLE, { timeout: 30_000 });
      await expect(guest2.getByTestId("guest-menu")).toHaveCount(0);
      await expect(guest2.getByTestId("order-submit")).toHaveCount(0);
      await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
      await guest2.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F088-venue-disabled-${info.project.name}.png` });
    } finally {
      await guest2.context().close();
    }
    // vlasnik isključenog lokala ne ulazi u panel
    await owner.goto("/panel");
    await expect(owner).toHaveURL(/\/iskljucen/, { timeout: 30_000 });

    // ponovo uključi: isti token, isti meni
    await card.getByRole("button", { name: "Uključi" }).click();
    await expect(card.getByTestId("venue-status")).toHaveText("Proba", { timeout: 30_000 });
    await openGuestFresh(page, token1);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("venue-name")).toContainText(venueName);
    await expect(page.getByTestId("table-name")).toContainText("Sto 1");
    await owner.goto("/panel");
    await expect(owner).toHaveURL(/\/panel$/, { timeout: 30_000 });

    // 4) AS-092: vlasnik deaktivira QR Sto 1 kroz panel
    await owner.goto("/panel/stolovi");
    await expect(owner.getByTestId("table-row")).toHaveCount(2, { timeout: 30_000 });
    await owner.getByRole("button", { name: "Deaktiviraj QR kod za Sto 1" }).click();
    await expect(owner.getByTestId("table-row").filter({ hasText: "Sto 1" }).getByTestId("table-active-status")).toHaveText("Neaktivan", { timeout: 30_000 });
    await openGuestFresh(page, token1);
    await expect(page.getByTestId("guest-inactive")).toContainText("QR kod nije aktivan", { timeout: 30_000 });
    await expect(page.getByTestId("guest-menu")).toHaveCount(0);
    await expect(page.getByTestId("order-submit")).toHaveCount(0);
    await page.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F088-qr-inactive-${info.project.name}.png` });
    // nuspojava: drugi sto istog lokala i dalje radi; nijedna porudžbina nije nastala
    await openGuestFresh(page, token2);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("table-name")).toContainText("Sto 2");
    expect((await admin.from("orders").select("id").eq("venue_id", vid)).data).toEqual([]);
  } finally {
    await ownerCtx.close();
    await supCtx.close();
    await strictCleanup(fx);
  }
});

async function openGuestFresh(page: Page, token: string): Promise<void> {
  await page.goto("about:blank");
  await page.goto(`/m/${token}`);
}

test("test_AS_043_registration_rejects_invalid_input_and_creates_nothing", async ({ page }) => {
  test.setTimeout(120_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, uniqueSuffix());
  try {
    const username = `test.f088b.${fx.sfx}`.slice(0, 30);
    await register(page, { username, email: `test-e2e-f088-bad-${fx.sfx}@example.invalid`, password: "kratka", venueName: `test-e2e-f088 Los ${fx.sfx}` });
    await expect(page.locator("#password-error")).toContainText("Lozinka mora imati najmanje 8 znakova", { timeout: 30_000 });
    await expect(page).toHaveURL(/\/registracija/);
    const p = await admin.from("profiles").select("id").eq("username", username);
    expect(p.error).toBeNull();
    expect(p.data).toEqual([]);
    const v = await admin.from("venues").select("id").eq("name", `test-e2e-f088 Los ${fx.sfx}`);
    expect(v.data).toEqual([]);
  } finally {
    await strictCleanup(fx);
  }
});
