import { connection } from "next/server";
import { AdminFrame } from "@/components/admin/admin-frame";
import { requireRole } from "@/lib/auth/venue-access.server";

export async function AdminLayoutContent({ children }: { children: React.ReactNode }) {
  // Auth biblioteka čita Date.now(); bez connection() to je prerender upozorenje za prijavljene korisnike.
  await connection();
  await requireRole("admin");
  // poziv kao funkcija (ne element), da jsdom testovi layouta prikažu cijeli okvir
  return AdminFrame({ children });
}
