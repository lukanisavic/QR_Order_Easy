// F164 (dopuna F163): jedno pravilo za prepoznavanje TEST podataka u živoj bazi. Koriste ga teardown
// (tests/helpers/live-global-setup.ts, briše) i scripts/report-stale-test-data.mjs (samo prijavljuje).
// Pravi korisnik ili pravi lokal se NIKAD ne bira, čak ni kad mu ime slučajno sadrži oznaku pokretanja.

/** Regex sufiksa pokretanja: "<vrijeme base36 7-9 znakova><tag><2 znaka>". Bez tag-a: null (provjera sufiksa se preskače). */
export function suffixRegex(tag) {
  return tag ? new RegExp(`[a-z0-9]{7,9}${tag}[a-z0-9]{2}(?![a-z0-9])`) : null;
}

const hasSuffix = (text, re) => (re ? re.test(text) : true);

/** Test korisnik: e-mail počinje sa "test-", završava se na @example.invalid ili @x.test i (ako je tag zadat) sadrži sufiks pokretanja.
 *  Zaposleni (interna adresa @staff.qr-order-easy.invalid) su test samo ako adresa počinje sa "test-" ili "test." (pravi zaposleni se nikad ne bira). */
export function isTestUserEmail(email, tag) {
  if (typeof email !== "string") return false;
  const e = email.toLowerCase();
  if (e.endsWith("@staff.qr-order-easy.invalid")) {
    if (!(e.startsWith("test-") || e.startsWith("test."))) return false;
    return hasSuffix(e, suffixRegex(tag));
  }
  // F187: stari testovi su pravili korisnike "f0NN-...@example.invalid" (rezervisana RFC 2606 domena, nikad stvarna adresa).
  if (/^f\d{3}-[a-z0-9.-]+@example\.invalid$/.test(e)) return hasSuffix(e, suffixRegex(tag));
  if (!e.startsWith("test-")) return false;
  if (!(e.endsWith("@example.invalid") || e.endsWith("@x.test"))) return false;
  return hasSuffix(e, suffixRegex(tag));
}

/** Test lokal: vlasnik je test korisnik (prema isTestUserEmail) ILI naziv počinje sa "test" (bilo koja veličina slova) i sadrži sufiks. */
export function isTestVenue(venue, ownerEmails, tag) {
  if ((ownerEmails ?? []).some((e) => isTestUserEmail(e, tag))) return true;
  const name = venue.name ?? "";
  // F124: stari testovi (F008/F009/F010) su imenovali lokale "F0NN test <sufiks>" (bez test- prefiksa).
  if (/^F0\d\d test [a-z0-9]+$/.test(name)) return hasSuffix(name, suffixRegex(tag));
  // F187: stari F011 testovi: "F011 A <sufiks>" / "F011 B <sufiks>".
  if (/^F0\d\d [A-Z] [a-z0-9]+$/.test(name)) return hasSuffix(name, suffixRegex(tag));
  return /^test/i.test(name) && hasSuffix(name, suffixRegex(tag));
}

/** venues: [{id,name}], ownersByVenue: Map<venueId, string[] e-mailova vlasnika>. Vraća lokale za brisanje. */
export function selectVenues(venues, ownersByVenue, tag) {
  return venues.filter((v) => isTestVenue(v, ownersByVenue.get(v.id) ?? [], tag));
}

/** users: [{id,email}]. Vraća korisnike za brisanje. */
export function selectUsers(users, tag) {
  return users.filter((u) => isTestUserEmail(u.email, tag));
}

/** F180: test poruka kontakt forme: e-mail je test korisnik (isTestUserEmail), ILI (poruka samo sa telefonom, email null) ime je "test-f081 ..." i (ako je tag zadat) sadrži sufiks. */
export function isTestContactMessage(msg, tag) {
  if (typeof msg?.email === "string") return isTestUserEmail(msg.email, tag);
  if (msg?.email != null) return false;
  const name = typeof msg?.name === "string" ? msg.name : "";
  return name.toLowerCase().startsWith("test-f081 ") && hasSuffix(name.toLowerCase(), suffixRegex(tag));
}
