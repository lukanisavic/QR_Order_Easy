import { connection } from "next/server";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PanelLanguageSwitch } from "@/components/panel/language-switch";
import { requireRole } from "@/lib/auth/venue-access.server";

export async function AdminLayoutContent({ children }: { children: React.ReactNode }) {
  // Auth biblioteka čita Date.now(); bez connection() to je prerender upozorenje za prijavljene korisnike.
  await connection();
  await requireRole("admin");
  const t = await getTranslations("Areas");
  return (
    <>
      <PanelLanguageSwitch />
      <nav aria-label={t("adminNav")} className="flex gap-4 px-4" data-testid="admin-nav">
        <a className="underline focus-visible:outline-2" href="/admin">
          {t("adminHome")}
        </a>
        <Link className="underline focus-visible:outline-2" href="/admin/lokali/novi">
          {t("adminNewVenue")}
        </Link>
        <Link className="underline focus-visible:outline-2" href="/admin/poruke">
          {t("adminMessages")}
        </Link>
        <a className="underline focus-visible:outline-2" href="/nalog">
          {t("changePassword")}
        </a>
      </nav>
      {children}
    </>
  );
}
