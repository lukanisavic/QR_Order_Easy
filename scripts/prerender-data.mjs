// F224 (AS-062): test podaci i zaštite za check-prerender-warnings.mjs (izdvojeno da se može testirati bez baze).
import { randomBytes } from "node:crypto";

/** Nova nasumična lozinka; nigdje se ne ispisuje niti čuva. */
export const randomPassword = () => `Pw-${randomBytes(18).toString("base64url")}-a1`;

const LOCAL_HOSTS = ["127.0.0.1", "localhost", "[::1]"];

/** Poruka o odbijanju kada baza nije lokalna (ili URL nije postavljen), inače null. */
export function remoteDbRefusal(url, allowRemote) {
  if (allowRemote) return null;
  let host = "";
  try {
    const u = new URL(url ?? "");
    if (u.protocol === "http:" || u.protocol === "https:") host = u.hostname;
  } catch {
    /* prazan ili neispravan URL nije lokalan */
  }
  if (LOCAL_HOSTS.includes(host)) return null;
  return `Odbijeno: NEXT_PUBLIC_SUPABASE_URL nije lokalna baza (host='${host}'). Skripta pravi test naloge, uključujući superadmina. Samo uz izričitu dozvolu: CHECK_ALLOW_REMOTE_DB=1 u okruženju (ne u .env).`;
}

/** Evidencija napravljenih redova i naloga; remove() ih briše po id-u i vraća spisak neuspjelih koraka. */
export function createTestData(admin) {
  const userIds = [];
  const venueIds = [];
  const pending = new Set();
  let removal = null;

  // Pravljenje koje je u toku se evidentira: brisanje ga sačeka, da nalog ne nastane poslije čišćenja.
  const track = (run) => {
    if (removal) return Promise.reject(new Error("čišćenje je počelo: novi test podaci se ne prave"));
    const p = run();
    pending.add(p);
    const done = () => pending.delete(p);
    p.then(done, done);
    return p;
  };

  async function removeAll() {
    await Promise.allSettled([...pending]);
    const failures = [];
    const step = async (what, run) => {
      try {
        const { error } = await run();
        if (error) failures.push(`${what}: ${error.message}`);
      } catch (e) {
        failures.push(`${what}: ${e instanceof Error ? e.message : String(e)}`);
      }
    };
    for (const id of userIds) await step(`profil ${id}`, () => admin.from("profiles").delete().eq("id", id));
    for (const id of userIds) await step(`nalog ${id}`, () => admin.auth.admin.deleteUser(id));
    for (const id of venueIds) await step(`lokal ${id}`, () => admin.from("venues").delete().eq("id", id));
    return failures;
  }

  return {
    createVenue: (row) =>
      track(async () => {
        const v = await admin.from("venues").insert(row).select("id").single();
        if (v.error) throw v.error;
        venueIds.push(v.data.id);
        return v.data.id;
      }),
    createAccount: ({ email, password, profile }) =>
      track(async () => {
        const c = await admin.auth.admin.createUser({ email, password, email_confirm: true });
        if (c.error) throw c.error;
        userIds.push(c.data.user.id);
        const p = await admin.from("profiles").insert({ id: c.data.user.id, ...profile });
        if (p.error) throw p.error;
      }),
    remove: () => (removal ??= removeAll()),
  };
}

export const cleanupFailureMessage = (failures) =>
  `BRISANJE TEST PODATAKA NIJE USPJELO (obrisati ručno):\n${failures.join("\n")}`;

/**
 * Obrada prekida (Ctrl+C i sl.): obriši test podatke, ugasi procese, izađi s kodom != 0. Ponovljeni signal ne prekida
 * čišćenje. `current()` se čita u trenutku prekida; `running()` kaže da li je prekid u toku.
 */
export function createStopper({ current, exit = process.exit, log = console.error }) {
  let stopping = null;
  const stop = (signal) =>
    (stopping ??= (async () => {
      log(`Prekid (${signal}): brišem test podatke i gasim procese...`);
      const { data, closers = [] } = current();
      const [failures] = await Promise.all([data ? data.remove() : [], Promise.allSettled(closers.map((close) => close()))]);
      if (failures.length) log(cleanupFailureMessage(failures));
      exit(signal === "SIGINT" ? 130 : 143);
    })());
  return { stop, running: () => stopping };
}
