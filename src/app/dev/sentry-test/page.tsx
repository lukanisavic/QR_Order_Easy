import { notFound } from "next/navigation";

// Probna ruta: baca grešku samo u razvoju (u produkciji 404).
export default async function SentryTestPage() {
  if (process.env.NODE_ENV === "production") notFound();
  throw new Error("Sentry probna greška (server)");
}
