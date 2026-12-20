import { loadEnvConfig } from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, type Page, type TestInfo } from "@playwright/test";

loadEnvConfig(process.cwd());

export const PASSWORD = "Lozinka-123";

/** Service-role klijent, samo za pripremu podataka i čišćenje (nikad za radnje koje test provjerava). */
export function adminClient(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
}

export function suffix(info: TestInfo): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}${info.project.name.length}`;
}

/** Evidencija test podataka za čišćenje, i kad test padne. */
export class Fixture {
  venueIds: string[] = [];
  userIds: string[] = [];
  constructor(readonly admin: SupabaseClient, readonly sfx: string) {}

  async venue(label: string, status: "trial" | "disabled" = "trial"): Promise<string> {
    const r = await this.admin
      .from("venues")
      .insert({ name: `test-e2e-f154 ${label} ${this.sfx}`, status, trial_ends_at: status === "trial" ? new Date(Date.now() + 86_400_000 * 20).toISOString() : null })
      .select("id")
      .single();
    expect(r.error).toBeNull();
    this.venueIds.push(r.data!.id as string);
    return r.data!.id as string;
  }

  async user(tag: string, role: "owner" | "superadmin" | "staff", venueId: string | null): Promise<string> {
    const email = `test-e2e-f154-${tag}-${this.sfx}@example.invalid`;
    const c = await this.admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
    expect(c.error).toBeNull();
    this.userIds.push(c.data.user!.id);
    const p = await this.admin.from("profiles").insert({ id: c.data.user!.id, role, username: `test.f154${tag}.${this.sfx}`.slice(0, 30), venue_id: venueId, display_name: tag });
    expect(p.error).toBeNull();
    return email;
  }

  async cleanup(): Promise<void> {
    const a = this.admin;
    for (const id of this.venueIds) {
      await a.from("service_requests").delete().eq("venue_id", id);
      await a.from("orders").delete().eq("venue_id", id);
      await a.from("products").delete().eq("venue_id", id);
      await a.from("tables").delete().eq("venue_id", id);
      await a.from("categories").delete().eq("venue_id", id);
    }
    for (const id of this.userIds) await a.from("profiles").delete().eq("id", id);
    for (const id of this.userIds) await a.auth.admin.deleteUser(id);
    for (const id of this.venueIds) await a.from("venues").delete().eq("id", id);
  }
}

export async function login(page: Page, who: string): Promise<void> {
  await page.goto("/prijava");
  await page.getByLabel("Korisničko ime ili email").fill(who);
  await page.getByLabel("Lozinka").fill(PASSWORD);
  await page.getByRole("button", { name: "Prijavi se" }).click();
}

export async function tableToken(admin: SupabaseClient, venueId: string, number = 1): Promise<string> {
  const t = await admin.from("tables").insert({ venue_id: venueId, number, name: `Sto ${number}` }).select("token").single();
  expect(t.error).toBeNull();
  return t.data!.token as string;
}

export async function openGuest(page: Page, token: string): Promise<void> {
  // F162: goto na isti URL zadrži history.state pa stranica sama vrati ranije otvorenu kategoriju.
  // Svježi unos u istoriji (preko about:blank) daje uvijek prikaz kartica kategorija.
  await page.goto("about:blank");
  await page.goto(`/m/${token}`);
}

export async function guestCategoryNames(page: Page): Promise<string[]> {
  await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
  return page.getByTestId("category-name").allTextContents();
}
