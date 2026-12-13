import { Suspense } from "react";
import { connection } from "next/server";
import type { Area } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/venue-access.server";

async function Guard({ area, children }: { area: Area; children: React.ReactNode }) {
  // Auth biblioteka čita Date.now(); iza connection() to nije prerender upozorenje.
  await connection();
  await requireRole(area);
  return <>{children}</>;
}

/**
 * Zaštita po stranici (ne oslanja se samo na layout). Djeca se renderuju tek POSLIJE uspješne provjere uloge,
 * pa sadržaj koji učitava podatke ne može procuriti u stream prije redirecta.
 * Svaka stranica pod /admin, /panel i /osoblje mora koristiti ovo ili sama pozvati requireRole(area).
 */
export function PageGuard({ area, children }: { area: Area; children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Guard area={area}>{children}</Guard>
    </Suspense>
  );
}
