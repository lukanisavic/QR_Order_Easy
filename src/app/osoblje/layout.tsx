import { requireRole } from "@/lib/auth/venue-access.server";

export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireRole("osoblje");
  return <>{children}</>;
}
