import "@testing-library/jest-dom/vitest";

// U CI-ju žive testove protiv baze ne smijemo tiho preskakati: ako ključevi nedostaju, pada glasno.
if (process.env.CI) {
  const missing = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"].filter(
    (n) => !process.env[n] || process.env[n]!.trim() === "",
  );
  // Samo za testove koji se pokreću u CI-ju sa pravom bazom (CI_REAL_DB=1 postavlja radni tok).
  if (process.env.CI_REAL_DB === "1" && missing.length > 0) {
    throw new Error(`CI: živa baza je obavezna, nedostaju varijable: ${missing.join(", ")}`);
  }
}

// QR adrese zahtijevaju apsolutni sajt (NEXT_PUBLIC_SITE_URL); testovi dobijaju zadanu vrijednost.
process.env.NEXT_PUBLIC_SITE_URL ||= "https://qr.example.test";
