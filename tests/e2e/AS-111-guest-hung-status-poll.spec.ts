import { test, expect, type Request, type Route } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { openCategory, openWaiter } from "../helpers/open-category";
import { collectCleanup } from "../helpers/loud-cleanup";

/** Upit statusa porudžbina: GET /m/<token>/orders, a i stari oblik (Server Action sa samo dva tokena). */
function isStatusPoll(r: Request): boolean {
  if (r.method() === "GET") return /\/m\/[^/]+\/orders$/.test(new URL(r.url()).pathname);
  if (!r.headers()["next-action"]) return false;
  try {
    return Object.keys(JSON.parse(r.postData() ?? "")[0]).sort().join() === "deviceToken,token";
  } catch {
    return false;
  }
}

/** F204 (M9 scrutiny FU-C, eksperiment 3): jedan upit statusa nikad ne dobije odgovor. */
test("test_AS_111_guest_unanswered_status_poll_blocks_neither_polling_nor_calls_and_orders", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  let vid: string | undefined;
  try {
    vid = (await admin.from("venues").insert({ name: `test-e2e-f204 Lokal ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single()).data!.id as string;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    await admin.from("products").insert([{ venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 }]);
    const t = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single()).data!;
    const rows = async (table: "orders" | "service_requests") =>
      (await admin.from(table).select("id", { count: "exact", head: true }).eq("venue_id", vid!)).count;

    // Prvi upit (učitavanje liste) prolazi, sljedeći ostaje zauvijek bez odgovora, ostali prolaze.
    let polls = 0;
    let held: Route | null = null;
    await page.route("**/m/**", async (route) => {
      if (!isStatusPoll(route.request())) return route.fallback();
      polls += 1;
      if (polls === 2) held = route;
      else await route.fallback();
    });

    const addEspresso = async () => {
      await openCategory(page);
      await page.locator('[data-testid="guest-product"]', { hasText: "Espresso" }).getByTestId("product-add").click();
      await expect(page.getByTestId("cart-count")).toHaveText("1");
      await page.getByTestId("cart-button").click();
      await page.getByTestId("order-submit").click();
      await expect(page.getByTestId("order-confirmation")).toBeVisible({ timeout: 8_000 });
      await page.getByTestId("order-done").click();
    };

    await page.goto(`/m/${t.token}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    // lokalni dev server: page.route isključi keš pa Next-ova značka "Cache disabled" prekrije dugme korpe (u CI-u je nema)
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await addEspresso();
    await page.getByTestId("my-orders-button").click();
    await expect(page.getByTestId("my-order-status")).toHaveText("Čeka potvrdu", { timeout: 30_000 });
    await expect.poll(() => held !== null, { timeout: 20_000 }).toBe(true);

    // Dok upit visi: poziv konobaru mora odmah otići (prije isteka roka upita).
    await page.getByTestId("my-orders-close").click();
    await openWaiter(page);
    await page.getByTestId("call-waiter").click();
    await expect.poll(() => rows("service_requests"), { timeout: 8_000 }).toBe(1);

    // Ponovo otvorena lista: upit koji visi ne zaustavlja nove, i status se mijenja bez osvježavanja.
    await page.getByTestId("my-orders-button").click();
    await expect(page.getByTestId("my-order-status")).toHaveText("Čeka potvrdu", { timeout: 20_000 });
    held = null;
    polls = 1; // sljedeći upit ponovo ostaje bez odgovora, sada dok je lista otvorena
    await expect.poll(() => held !== null, { timeout: 20_000 }).toBe(true);
    await admin.from("orders").update({ status: "accepted" }).eq("venue_id", vid);
    await expect(page.getByTestId("my-order-status")).toHaveText("Prihvaćeno", { timeout: 30_000 });
    expect(polls).toBeGreaterThan(2);

    // I nova porudžbina prolazi poslije svega.
    await page.getByTestId("my-orders-close").click();
    await addEspresso();
    await expect.poll(() => rows("orders"), { timeout: 8_000 }).toBe(2);
  } finally {
    expect.soft(await collectCleanup(async (step) => {
      if (vid) {
        await step(admin.from("service_requests").delete().eq("venue_id", vid));
        await step(admin.from("orders").delete().eq("venue_id", vid));
        await step(admin.from("products").delete().eq("venue_id", vid));
        await step(admin.from("tables").delete().eq("venue_id", vid));
        await step(admin.from("categories").delete().eq("venue_id", vid));
        await step(admin.from("venues").delete().eq("id", vid));
      }
    }), "čišćenje test podataka").toEqual([]);
  }
});
