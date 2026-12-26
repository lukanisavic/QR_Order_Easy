"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { PanelNavIcon } from "@/components/panel/icons";
import { useActiveOrderCount } from "@/components/panel/use-active-order-count";
import { isNavActive, PANEL_NAV } from "@/lib/panel/nav";
import type { StaffIdentity } from "@/lib/staff/identity";

const ITEM = "flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-[17px] focus-visible:outline-2";
const ITEM_ACTIVE = "bg-sidebar-primary font-bold text-sidebar-primary-foreground";
const ITEM_IDLE = "font-medium text-sidebar-foreground hover:bg-sidebar-accent";
const FOCUSABLE = "a[href], button:not([disabled])";

type Props = {
  /** Logo i prekidač jezika (vrh trake, na telefonu zaglavlje). */
  brand?: ReactNode;
  identity?: StaffIdentity | null;
  venueId?: string;
  initialCount?: number;
};

/**
 * F219 (AS-207): navigacija vlasnika. Od md naviše tamnoplava bočna traka; na telefonu zaglavlje sa dugmetom „Meni“
 * koje otvara cijeli spisak preko ekrana (fokus ostaje unutra, Escape zatvara). Jedan DOM: svaka stavka postoji jednom.
 */
export function PanelSidebar({ brand, identity = null, venueId, initialCount = 0 }: Props = {}) {
  const t = useTranslations("PanelNav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const count = useActiveOrderCount(venueId, initialCount, pathname);

  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // prozor proširen na širinu sa bočnom trakom: meni više nije preko ekrana
    const wide = window.matchMedia?.("(min-width: 768px)");
    const onWide = () => wide?.matches && setOpen(false);
    wide?.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = previous;
      wide?.removeEventListener("change", onWide);
    };
  }, [open]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== "Tab") return;
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const badge = (className: string) => (
    <span aria-hidden="true" data-testid="panel-active-count" className={`h-[26px] min-w-[26px] rounded-full px-1.5 text-center text-[15px] leading-[26px] font-bold ${className}`}>
      {count}
    </span>
  );

  return (
    <div
      data-testid="panel-sidebar"
      role={open ? "dialog" : undefined}
      aria-modal={open || undefined}
      aria-label={open ? t("label") : undefined}
      onKeyDown={onKeyDown}
      className={`on-navy z-30 flex flex-col bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:h-dvh md:w-[236px] md:shrink-0 md:overflow-y-auto ${open ? "max-md:fixed max-md:inset-0 max-md:overflow-y-auto" : "sticky top-0"}`}
    >
      <header data-testid="panel-header" className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 md:flex-col md:items-start md:gap-4 md:px-[22px] md:pt-[22px] md:pb-6">
        {brand}
        <button
          ref={toggle}
          type="button"
          aria-expanded={open}
          aria-controls="panel-nav"
          onClick={() => setOpen((v) => !v)}
          className="relative flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-border px-2.5 text-base font-semibold focus-visible:outline-2 md:hidden"
        >
          <PanelNavIcon name={open ? "close" : "menu"} size={20} />
          {open ? t("close") : t("menu")}
          {!open && count > 0 && badge("absolute -top-2 -right-2 bg-sidebar-primary text-sidebar-primary-foreground")}
        </button>
      </header>
      <nav id="panel-nav" aria-label={t("label")} data-testid="panel-nav" data-open={open} className={`${open ? "flex" : "hidden"} flex-col gap-1 px-3.5 pt-1 pb-4 md:flex`}>
        {PANEL_NAV.map(({ key, href }) => {
          const active = isNavActive(href, pathname);
          const withCount = key === "orders" && count > 0;
          return (
            <a
              key={key}
              href={href}
              aria-current={active ? "page" : undefined}
              aria-describedby={withCount ? "panel-active-count-text" : undefined}
              onClick={() => setOpen(false)}
              className={`${ITEM} ${active ? ITEM_ACTIVE : ITEM_IDLE}`}
            >
              <PanelNavIcon name={key} />
              <span className="min-w-0 flex-1">{t(key)}</span>
              {withCount && badge(active ? "bg-sidebar text-sidebar-foreground" : "bg-sidebar-primary text-sidebar-primary-foreground")}
            </a>
          );
        })}
        <a href="/nalog" aria-current={pathname === "/nalog" ? "page" : undefined} className={`${ITEM} ${pathname === "/nalog" ? ITEM_ACTIVE : ITEM_IDLE}`}>
          <PanelNavIcon name="account" />
          <span className="min-w-0 flex-1">{t("account")}</span>
        </a>
      </nav>
      {count > 0 && (
        <span id="panel-active-count-text" className="sr-only">
          {t("activeCount", { count })}
        </span>
      )}
      {identity && (
        <div className={`${open ? "block" : "hidden"} mt-auto border-t border-sidebar-border px-6 py-4 md:block`} data-testid="panel-identity">
          <p className="text-[17px] font-semibold [overflow-wrap:anywhere]">{identity.username}</p>
          {identity.venueName && <p className="text-[15px] text-brand-navy-muted [overflow-wrap:anywhere]">{identity.venueName}</p>}
        </div>
      )}
    </div>
  );
}
