import { connection } from "next/server";
import { StaffShell } from "@/components/staff/staff-shell";
import { STAFF_BASE } from "@/lib/staff/nav";

export async function OsobljeLayoutContent({ children }: { children: React.ReactNode }) {
  // Auth biblioteka čita Date.now(); bez connection() to je prerender upozorenje za prijavljene korisnike.
  await connection();
  // Pozvano kao funkcija (a ne kao element), pa je ishod već izrenderiran sadržaj.
  return StaffShell({ area: "osoblje", base: STAFF_BASE, children });
}
