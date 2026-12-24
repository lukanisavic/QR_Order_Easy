import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { isTestContactMessage } from "../../scripts/test-data-rules.mjs";

loadEnvConfig(process.cwd());

// F183: pravi submit kontakt forme (bez mock-a). Email se ne šalje: webServer.env u playwright.config.ts prazni RESEND_*/CONTACT_*.
// Testna poruka ima e-mail test-...@example.invalid (pravilo iz scripts/test-data-rules.mjs); red i red ograničenja se brišu, a greška čišćenja ruši test.
test.describe("kontakt forma: pravi submit", () => {
  test.skip(!process.env.SUPABASE_SECRET_KEY, "Nema SUPABASE_SECRET_KEY");

  test("test_AS_014_error_next_to_empty_field_and_other_fields_keep_values", async ({ page }) => {
    await page.goto("/");
    const form = page.getByTestId("contact-form");
    await form.getByLabel("Naziv lokala").fill("Test Lokal Kafe");
    await form.getByLabel("Email ili telefon").fill("test-e2e-f183-keep@example.invalid");
    await form.getByLabel("Poruka").fill("Ovo je testna poruka koja mora ostati");
    await form.getByRole("button", { name: "Pošalji poruku" }).click();
    const alert = form.getByRole("alert");
    await expect(alert).toHaveCount(1);
    await expect(alert).toContainText("Unesite ime");
    await expect(form.getByLabel("Ime")).toHaveAttribute("aria-invalid", "true");
    await expect(form.getByLabel("Ime")).toHaveValue("");
    await expect(form.getByLabel("Naziv lokala")).toHaveValue("Test Lokal Kafe");
    await expect(form.getByLabel("Email ili telefon")).toHaveValue("test-e2e-f183-keep@example.invalid");
    await expect(form.getByLabel("Poruka")).toHaveValue("Ovo je testna poruka koja mora ostati");
  });

  test("test_AS_013_valid_submit_stores_message_and_shows_confirmation", async ({ page }, info) => {
    test.setTimeout(120_000);
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const email = `test-e2e-f183-${sfx}@example.invalid`;
    const ip = `203.0.113.${100 + Math.floor(Math.random() * 100)}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    let failure: unknown;
    try {
      await page.setExtraHTTPHeaders({ "x-forwarded-for": ip });
      await page.goto("/");
      const form = page.getByTestId("contact-form");
      await form.getByLabel("Ime").fill("Test E2E F183");
      await form.getByLabel("Naziv lokala").fill(`Test Lokal ${sfx}`);
      await form.getByLabel("Email ili telefon").fill(email);
      await form.getByLabel("Poruka").fill("Automatska testna poruka, briše se.");
      await form.getByRole("button", { name: "Pošalji poruku" }).click();
      await expect(page.getByTestId("contact-success")).toBeVisible({ timeout: 60_000 });
      await expect(page.getByTestId("contact-form")).toHaveCount(0);
      const rows = await admin.from("contact_messages").select("id,email,name,message").eq("email", email);
      expect(rows.error).toBeNull();
      expect(rows.data).toHaveLength(1);
      expect(rows.data![0].message).toBe("Automatska testna poruka, briše se.");
    } catch (e) {
      failure = e;
    }
    // Čišćenje (mora glasno pasti, ali nikad ne smije sakriti stvarni uzrok pada testa)
    let cleanupError: unknown;
    try {
      const found = await admin.from("contact_messages").select("id,email,name").eq("email", email);
      if (found.error) throw new Error(`čišćenje: čitanje poruka ${found.error.message}`);
      const ids = (found.data ?? []).filter((m) => isTestContactMessage(m, undefined)).map((m) => m.id);
      if ((found.data ?? []).length !== ids.length) throw new Error("čišćenje: red ne odgovara pravilima test podataka, ne brišem");
      if (ids.length > 0) {
        const del = await admin.from("contact_messages").delete().in("id", ids);
        if (del.error) throw new Error(`čišćenje: brisanje poruke ${del.error.message}`);
      }
      const clr = await admin.rpc("auth_throttle_clear", { p_scope: "contact", p_key: email, p_ip: ip });
      if (clr.error) throw new Error(`čišćenje: brisanje reda ograničenja ${clr.error.message}`);
      const left = await admin.from("contact_messages").select("id").eq("email", email);
      if (left.error || (left.data ?? []).length > 0) throw new Error("čišćenje: poruka je ostala u bazi");
    } catch (e) {
      cleanupError = e;
    }
    if (failure) {
      if (cleanupError) console.error(`čišćenje je takođe palo: ${String(cleanupError)}`);
      throw failure; // prvobitni pad ima prednost nad greškom čišćenja
    }
    if (cleanupError) throw cleanupError;
  });
});
