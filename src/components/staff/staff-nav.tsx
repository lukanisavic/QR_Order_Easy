"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { isStaffTabActive, STAFF_BASE, staffNav } from "@/lib/staff/nav";

/** Tabovi panela osoblja: vodoravna traka koja se na uskom ekranu prelama u red ispod (F168: „Moj nalog“ ne smije biti odsječen), ciljevi dodira min. 44 px. */
export function StaffNav({ base = STAFF_BASE, showAccount = true }: { base?: string; showAccount?: boolean } = {}) {
  const t = useTranslations("StaffNav");
  const pathname = usePathname();
  return (
    <nav aria-label={t("label")} data-testid="staff-nav" className="flex flex-wrap items-center gap-x-1 border-b px-2">
      {staffNav(base).map(({ key, href }) => {
        const active = isStaffTabActive(href, pathname, base);
        return (
          <Link
            key={key}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-2 px-3 text-sm focus-visible:outline-2 ${active ? "border-foreground font-semibold" : "border-transparent hover:bg-muted"}`}
          >
            {t(key)}
          </Link>
        );
      })}
      {showAccount && (
      <a href="/nalog" className="ml-auto flex min-h-11 shrink-0 items-center whitespace-nowrap px-3 text-sm underline focus-visible:outline-2">
        {t("account")}
      </a>
      )}
    </nav>
  );
}
