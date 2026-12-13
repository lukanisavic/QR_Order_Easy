"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { MenuIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { isNavActive, PANEL_NAV } from "@/lib/panel/nav";

/** Bočni meni vlasnika; na telefonu je sklopljen iza dugmeta. */
export function PanelSidebar() {
  const t = useTranslations("PanelNav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="md:w-56 md:shrink-0 md:border-r" data-testid="panel-sidebar">
      <div className="flex items-center justify-between p-2 md:hidden">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={open}
          aria-controls="panel-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <XIcon aria-hidden /> : <MenuIcon aria-hidden />}
          {open ? t("close") : t("menu")}
        </Button>
      </div>
      <nav
        id="panel-nav"
        aria-label={t("label")}
        data-testid="panel-nav"
        data-open={open}
        className={`${open ? "flex" : "hidden"} flex-col gap-1 p-2 md:flex`}
      >
        {PANEL_NAV.map(({ key, href }) => {
          const active = isNavActive(href, pathname);
          return (
            <a
              key={key}
              href={href}
              aria-current={active ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={`rounded px-3 py-2 text-sm focus-visible:outline-2 ${active ? "bg-muted font-semibold" : "hover:bg-muted"}`}
            >
              {t(key)}
            </a>
          );
        })}
        <a href="/nalog" className="mt-2 rounded px-3 py-2 text-sm underline focus-visible:outline-2">
          {t("account")}
        </a>
      </nav>
    </div>
  );
}
