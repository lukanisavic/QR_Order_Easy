import { Suspense } from "react";
import { connection } from "next/server";
import { StaffShell } from "@/components/staff/staff-shell";
import { OWNER_STAFF_BASE } from "@/lib/staff/nav";

async function Content({ children }: { children: React.ReactNode }) {
  await connection();
  return (
    <StaffShell area="panel" base={OWNER_STAFF_BASE}>
      {children}
    </StaffShell>
  );
}

/** F062: vlasnik vidi ista četiri ekrana kao osoblje; jedna pretplata i jedan zvuk za cijeli odjeljak. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Content>{children}</Content>
    </Suspense>
  );
}
