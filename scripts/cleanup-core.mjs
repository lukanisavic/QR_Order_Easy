// F195 (M9 FU-1): logika skripte za čišćenje test podataka, odvojena da se može testirati lažnom bazom.
// Pravila izbora su u test-data-rules.mjs; ovdje su zaštite oko brisanja.
import { isProtectedVenue, isTestContactMessage, isTestUserEmail, isTestVenue, looksLikeTestVenueName } from "./test-data-rules.mjs";

export const DEFAULT_MAX_DELETE = 50;
const PAGE = 1000;
const MAX_PAGES = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "local" za lokalni stack, inače prvi dio host imena (<ref>.supabase.co). */
export function projectRef(url) {
  const host = new URL(url).hostname;
  return ["localhost", "127.0.0.1", "[::1]"].includes(host) ? "local" : host.split(".")[0];
}

/** Baca na nepoznat ili neispravan argument (greška u kucanju ne smije tiho proširiti brisanje). */
export function parseArgs(argv, env = {}) {
  const o = { doDelete: false, minutes: 60, max: DEFAULT_MAX_DELETE, out: undefined, tag: env.TEST_RUN_TAG || null, venueIds: null, confirmRef: null };
  for (const a of argv) {
    const i = a.indexOf("=");
    const key = i < 0 ? a : a.slice(0, i);
    const value = i < 0 ? "" : a.slice(i + 1);
    if (a === "--delete") o.doDelete = true;
    else if (key === "--min") o.minutes = value === "" ? NaN : Number(value);
    else if (key === "--max") o.max = value === "" ? NaN : Number(value);
    else if (key === "--out" && value) o.out = value;
    else if (key === "--tag") o.tag = value;
    else if (key === "--venues") o.venueIds = [...new Set(value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))];
    else if (key === "--confirm") o.confirmRef = value;
    else throw new Error(`Nepoznat argument: ${a}`);
  }
  if (!Number.isFinite(o.minutes) || o.minutes < 0) throw new Error("--min mora biti broj >= 0.");
  if (!Number.isInteger(o.max) || o.max < 1) throw new Error("--max mora biti cijeli broj >= 1.");
  if (o.tag !== null && !/^[a-z0-9]{3}$/.test(o.tag)) throw new Error("Oznaka pokretanja mora imati tačno 3 znaka [a-z0-9].");
  if (o.venueIds !== null && (o.venueIds.length === 0 || !o.venueIds.every((id) => UUID.test(id)))) throw new Error("--venues mora biti spisak UUID-ova razdvojenih zarezom.");
  return o;
}

async function fetchAll(admin, table, columns, filter = (q) => q) {
  const rows = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await filter(admin.from(table).select(columns)).order("id").range(page * PAGE, page * PAGE + PAGE - 1);
    if (error || !data) throw new Error(`Čitanje ${table} nije uspjelo: ${error?.message ?? "nema podataka"}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
  throw new Error(`Čitanje ${table}: previše redova.`);
}

/** Čita sve što je potrebno za izbor. Svaka greška čitanja baca: nepotpuna slika ne smije voditi do brisanja. */
export async function readSnapshot(admin) {
  const users = [];
  for (let page = 1; ; page++) {
    if (page > MAX_PAGES) throw new Error("listUsers: previše korisnika.");
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data?.users) throw new Error(`listUsers nije uspio: ${error?.message ?? "nema podataka"}`);
    users.push(...data.users);
    if (data.users.length < 200) break;
  }
  const profiles = await fetchAll(admin, "profiles", "id,venue_id,role", (q) => q.not("venue_id", "is", null));
  const venues = await fetchAll(admin, "venues", "id,name,created_at");
  const messages = await fetchAll(admin, "contact_messages", "id,email,name,created_at", (q) => q.or("email.like.test-%,email.is.null"));
  const emailById = new Map(users.map((u) => [u.id, u.email ?? ""]));
  const ownersByVenue = new Map();
  for (const p of profiles) {
    if (p.role === "owner") ownersByVenue.set(p.venue_id, [...(ownersByVenue.get(p.venue_id) ?? []), emailById.get(p.id) ?? ""]);
  }
  return { users, profiles, venues, messages, emailById, ownersByVenue };
}

/** Šta bi se obrisalo. Baca ako izričit spisak lokala sadrži nepostojeći, zaštićen ili tuđi (pravi vlasnik) lokal. */
export function planCleanup(snap, { tag, venueIds, minutes }, now = Date.now()) {
  const cutoff = now - minutes * 60_000;
  const old = (row) => Date.parse(row.created_at) < cutoff;
  let venues;
  if (venueIds) {
    venues = venueIds.map((id) => {
      const v = snap.venues.find((x) => x.id.toLowerCase() === id);
      if (!v) throw new Error(`Lokal ${id} ne postoji.`);
      if (isProtectedVenue(v)) throw new Error(`Lokal ${id} je zaštićen (demo).`);
      const owners = snap.ownersByVenue.get(v.id) ?? [];
      if (owners.some((e) => !isTestUserEmail(e, null))) throw new Error(`Lokal ${id} ima vlasnika koji nije test korisnik.`);
      // F208: bez vlasnika ostaje samo naziv kao dokaz. "Testo Pizza" nije test naziv ("test" iza kojeg slijedi slovo).
      const testName = looksLikeTestVenueName(v.name) && !/^test\p{L}/iu.test(v.name);
      if (owners.length === 0 && !testName) throw new Error(`Lokal ${id} nema vlasnika, a naziv ne liči na test lokal.`);
      return v;
    });
  } else {
    venues = snap.venues.filter((v) => isTestVenue(v, snap.ownersByVenue.get(v.id) ?? [], tag) && old(v));
  }
  const doomed = new Set(venues.map((v) => v.id));
  // Vlasnik lokala koji ostaje se ne briše (lokal ne smije ostati bez vlasnika).
  const keptOwners = new Set(snap.profiles.filter((p) => p.role === "owner" && !doomed.has(p.venue_id)).map((p) => p.id));
  const members = new Set(snap.profiles.filter((p) => doomed.has(p.venue_id)).map((p) => p.id));
  const users = snap.users.filter(
    (u) => !keptOwners.has(u.id) && (venueIds ? members.has(u.id) && isTestUserEmail(u.email, null) : isTestUserEmail(u.email, tag) && old(u)),
  );
  const messages = venueIds ? [] : snap.messages.filter((m) => isTestContactMessage(m, tag) && old(m));
  return { venues, users, messages };
}

function report(plan, snap, opts) {
  const lines = [
    `# Cleanup list (${opts.doDelete ? "delete requested" : "dry run"})`,
    "",
    `Pravilo: scripts/test-data-rules.mjs; ${opts.venueIds ? "izričit spisak lokala" : `${opts.tag ? "sa oznakom pokretanja" : "bez oznake (samo test vlasnici)"}, starije od ${opts.minutes} min`}.`,
    "",
    "## venues (id | name | created_at | test owners)",
  ];
  for (const v of plan.venues) {
    const own = (snap.ownersByVenue.get(v.id) ?? []).filter((e) => isTestUserEmail(e, null));
    lines.push(`- ${v.id} | ${v.name} | ${v.created_at} | ${own.length ? own.join(", ") : "-"}`);
  }
  lines.push("", "## auth users (id | email | created_at)");
  for (const u of plan.users) lines.push(`- ${u.id} | ${u.email} | ${u.created_at}`);
  lines.push("", "## contact_messages (id | created_at)");
  for (const m of plan.messages) lines.push(`- ${m.id} | ${m.created_at}`);
  lines.push("", `Ukupno: ${plan.venues.length} lokala, ${plan.users.length} korisnika, ${plan.messages.length} kontakt poruka.`);
  return lines;
}

/** Vraća { code, text }. code: 0 uspjeh, 1 dio brisanja nije uspio, 2 odbijeno ili čitanje nije uspjelo (ništa nije obrisano). */
export async function runCleanup({ admin, url, argv, env = {}, now = Date.now(), logError = console.error }) {
  const refuse = (message) => {
    logError(message);
    return { code: 2, text: "" };
  };
  let opts;
  let plan;
  let snap;
  try {
    opts = parseArgs(argv, env);
    if (opts.doDelete) {
      if (!opts.tag && !opts.venueIds) return refuse("--delete traži TEST_RUN_TAG (ili --tag=xyz) ili --venues=<id,...>. Ništa nije obrisano.");
      if (opts.tag && opts.venueIds) return refuse("Zadajte ili oznaku pokretanja ili --venues, ne oboje. Ništa nije obrisano.");
      const ref = projectRef(url);
      if (ref !== "local" && opts.confirmRef !== ref) return refuse(`Brisanje na projektu "${ref}" traži potvrdu --confirm=${ref}. Ništa nije obrisano.`);
    }
    snap = await readSnapshot(admin);
    plan = planCleanup(snap, opts, now);
  } catch (e) {
    return refuse(`${e instanceof Error ? e.message : String(e)} Ništa nije obrisano.`);
  }
  const lines = report(plan, snap, opts);
  const done = (code) => ({ code, text: lines.join("\n") + "\n", out: opts.out });
  if (!opts.doDelete) return done(0);

  const total = plan.venues.length + plan.users.length + plan.messages.length;
  if (total > opts.max) {
    logError(`Za brisanje je ${total} stavki, a najviše je dozvoljeno ${opts.max} (--max=N). Ništa nije obrisano.`);
    return done(2);
  }
  let fail = 0;
  const failed = (what, error) => {
    fail++;
    logError(`${what}: ${error.message}`);
  };
  const keptUsers = new Set();
  for (const v of plan.venues) {
    const r = await admin.rpc("cleanup_delete_venue", { p_venue_id: v.id });
    if (r.error) {
      failed(`venue ${v.id}`, r.error);
      for (const p of snap.profiles) if (p.venue_id === v.id) keptUsers.add(p.id); // lokal ostaje cijeli, sa nalozima
    }
  }
  if (plan.messages.length) {
    const r = await admin.from("contact_messages").delete().in("id", plan.messages.map((m) => m.id));
    if (r.error) failed("contact_messages", r.error);
  }
  for (const u of plan.users) {
    if (keptUsers.has(u.id)) continue;
    const r = await admin.auth.admin.deleteUser(u.id);
    if (r.error) failed(`user ${u.id}`, r.error);
  }
  lines.push(`Brisanje završeno, grešaka: ${fail}.`);
  return done(fail ? 1 : 0);
}
