"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { LogoMark } from "@/components/brand/logo";

/** Posljednja linija odbrane: bilježi grešku u Sentry i prikazuje jednostavnu poruku. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset?: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="sr">
      <body style={{ margin: 0, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "#eff1f5", color: "#0e1726", colorScheme: "light", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ width: "100%", maxWidth: 448, boxSizing: "border-box", padding: 24, borderRadius: 20, border: "1px solid #c9d0db", borderTop: "4px solid #f2a01e", background: "#ffffff", textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 10, fontSize: 20, fontWeight: 700 }}>
            <LogoMark size={48} />
            <span aria-hidden="true">QR Order Easy</span>
          </div>
          <h1 style={{ fontSize: 26, lineHeight: 1.25 }}>Došlo je do greške</h1>
          <p style={{ fontSize: 17, color: "#4a5568" }}>Nešto je pošlo naopako. Molimo osvježite stranicu i pokušajte ponovo.</p>
          <button type="button" onClick={() => reset?.()} style={{ minHeight: 48, padding: "0 24px", border: 0, borderRadius: 12, background: "#f2a01e", color: "#0e1726", fontSize: 16, fontWeight: 700, cursor: "pointer" }}>
            Pokušaj ponovo
          </button>
        </main>
      </body>
    </html>
  );
}
