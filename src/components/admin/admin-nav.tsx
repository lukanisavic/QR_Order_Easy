"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type AdminNavLabels = { nav: string; home: string; newVenue: string; messages: string; password: string };

const ITEM = "flex min-h-12 items-center rounded-xl px-3.5 text-base focus-visible:outline-2 md:text-[17px]";
const ACTIVE = "bg-sidebar-primary font-bold text-sidebar-primary-foreground";
const IDLE = "font-medium text-sidebar-foreground hover:bg-sidebar-accent";

/** F220 (AS-207): navigacija superadmina; na telefonu dva reda pod zaglavljem, od md naviše spisak u bočnoj traci. */
export function AdminNav({ labels }: { labels: AdminNavLabels }) {
  const path = usePathname() ?? "";
  const current = path === "/nalog" ? "/nalog" : ["/admin/lokali/novi", "/admin/poruke"].find((p) => path.startsWith(p)) ?? "/admin";
  const props = (href: string) => ({
    href,
    "aria-current": current === href ? ("page" as const) : undefined,
    className: `${ITEM} ${current === href ? ACTIVE : IDLE}`,
  });
  return (
    <nav aria-label={labels.nav} className="grid grid-cols-2 gap-1 px-3.5 pt-1 pb-3 md:flex md:flex-col md:pb-4" data-testid="admin-nav">
      <a {...props("/admin")}>{labels.home}</a>
      <Link {...props("/admin/lokali/novi")}>{labels.newVenue}</Link>
      <Link {...props("/admin/poruke")}>{labels.messages}</Link>
      <a {...props("/nalog")}>{labels.password}</a>
    </nav>
  );
}
