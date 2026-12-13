import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

loadEnvConfig(process.cwd());

// Pazi: poruke prijevoda (JSON) se šalju svima, pa tražimo strukturne markere (tag/atribut), ne goli tekst.
// Odgovor smije curiti i kad guard u Suspense-u pošalje 200 + klijentski redirect, pa gledamo SAV HTML tijelo.
const ADMIN_MARKERS = ['data-area="admin', 'data-testid="admin-nav"', 'data-testid="venue-card"', ">Superadmin panel<", 'data-testid="owner-username"'];
const PANEL_MARKERS = ['data-area="panel"', 'data-page="', ">Panel lokala<", 'data-area="osoblje"', ">Panel osoblja<"];

test.describe("F131 streamed guard: HTML ne curi sadržaj pogrešnoj ulozi", () => {
  test("test_AS_037_AS_038_AS_169_wrong_role_html_has_no_protected_content", async ({ browser }, info) => {
    test.setTimeout(300_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const venueName = `test-e2e-f131 TajniLokal ${sfx}`;
    const userIds: string[] = [];
    const venueIds: string[] = [];
    const ctxs: Awaited<ReturnType<typeof browser.newContext>>[] = [];
    const login = async (who: string): Promise<Page> => {
      const ctx = await browser.newContext();
      ctxs.push(ctx);
      const p = await ctx.newPage();
      await p.goto("/prijava");
      await p.getByLabel("Korisničko ime ili email").fill(who);
      await p.getByLabel("Lozinka").fill("Lozinka-123");
      await p.getByRole("button", { name: "Prijavi se" }).click();
      return p;
    };
    const html = async (p: Page, path: string) => {
      const res = await p.request.get(path, { maxRedirects: 0 });
      return { status: res.status(), body: await res.text() };
    };
    try {
      const mkVenue = async (n: string, status: string) => {
        const v = await admin.from("venues").insert({ name: n, status, trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
        venueIds.push(v.data!.id as string);
        return v.data!.id as string;
      };
      const mkUser = async (tag: string, role: "owner" | "staff" | "superadmin", venueId: string | null) => {
        const email = `test-e2e-f131-${tag}-${sfx}@example.invalid`;
        const c = await admin.auth.admin.createUser({ email, password: "Lozinka-123", email_confirm: true });
        userIds.push(c.data.user!.id);
        await admin.from("profiles").insert({ id: c.data.user!.id, role, username: `test.e131${tag}.${sfx}`.slice(0, 30), venue_id: venueId, display_name: tag });
        return email;
      };
      const vid = await mkVenue(venueName, "trial");
      const offId = await mkVenue(`${venueName} off`, "disabled");
      const penId = await mkVenue(`${venueName} pen`, "pending");
      const owner = await mkUser("own", "owner", vid);
      const staff = await mkUser("stf", "staff", vid);
      const offOwner = await mkUser("off", "owner", offId);
      const penOwner = await mkUser("pen", "owner", penId);
      const sup = await mkUser("sup", "superadmin", null);

      const adminPaths = ["/admin", "/admin/lokali/novi", `/admin/lokali/${vid}/lozinka`];

      // kontrola: superadmin ZAISTA vidi markere (test bi padao da provjera ne radi)
      const sp = await login(sup);
      await expect(sp).toHaveURL(/\/admin$/, { timeout: 30_000 });
      const control = await html(sp, `/admin/lokali/${vid}/lozinka`);
      expect(control.status).toBe(200);
      expect(control.body).toContain('data-area="admin-reset-password"');
      expect(control.body).toContain(venueName);

      // AS-037: vlasnik i zaposleni
      for (const [who, home] of [[owner, /\/panel$/], [staff, /\/osoblje$/]] as const) {
        const p = await login(who);
        await expect(p).toHaveURL(home, { timeout: 30_000 });
        for (const path of adminPaths) {
          const r = await html(p, path);
          for (const m of [...ADMIN_MARKERS, venueName]) expect(r.body, `${path} curi "${m}"`).not.toContain(m);
          expect([200, 307, 308]).toContain(r.status);
        }
      }

      // AS-038: zaposleni ne dobija sadržaj vlasničkih stranica
      const sf = await login(staff);
      await expect(sf).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
      for (const sub of ["", "/proizvodi", "/kategorije", "/stolovi", "/zaposleni", "/statistika", "/podesavanja"]) {
        const r = await html(sf, `/panel${sub}`);
        for (const m of PANEL_MARKERS) expect(r.body, `/panel${sub} curi "${m}"`).not.toContain(m);
      }

      // isključen i na čekanju vlasnik: nikakav sadržaj panela
      for (const who of [offOwner, penOwner]) {
        const p = await login(who);
        await expect(p).toHaveURL(/\/(iskljucen|na-cekanju)/, { timeout: 30_000 });
        for (const sub of ["", "/proizvodi", "/stolovi"]) {
          const r = await html(p, `/panel${sub}`);
          for (const m of PANEL_MARKERS) expect(r.body, `/panel${sub} curi "${m}"`).not.toContain(m);
        }
      }
    } finally {
      for (const c of ctxs) await c.close();
      for (const id of userIds) await admin.from("profiles").delete().eq("id", id);
      for (const id of userIds) await admin.auth.admin.deleteUser(id);
      for (const id of venueIds) await admin.from("venues").delete().eq("id", id);
    }
  });
});
