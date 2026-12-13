"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/** Posljednja linija odbrane: bilježi grešku u Sentry i prikazuje jednostavnu poruku. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="sr">
      <body>
        <h1>Došlo je do greške</h1>
        <p>Nešto je pošlo naopako. Molimo osvježite stranicu i pokušajte ponovo.</p>
      </body>
    </html>
  );
}
