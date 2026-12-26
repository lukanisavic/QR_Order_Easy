"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { ACTIVE_COUNT_EVENT } from "@/components/panel/use-active-order-count";
import { StaffIcon } from "@/components/staff/icons";
import { useStaffOrdersOptional } from "@/components/staff/staff-orders-provider";
import { PAGE_TITLE } from "@/components/staff/ui";
import { isStaffTabActive, STAFF_BASE, staffNav } from "@/lib/staff/nav";

const ITEM =
  "relative flex h-[52px] min-h-11 min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-1 rounded-xl text-[13px] leading-tight focus-visible:outline-2 md:h-12 md:flex-none md:basis-auto md:flex-row md:justify-start md:gap-3 md:px-3.5 md:text-[17px]";
const ITEM_ACTIVE = "font-bold md:bg-sidebar-primary md:text-sidebar-primary-foreground";
const ITEM_IDLE = "font-medium md:text-sidebar-foreground md:hover:bg-sidebar-accent";
const PILL = "relative flex h-[31px] w-[52px] items-center justify-center rounded-2xl md:h-auto md:w-auto";

/**
 * Navigacija osoblja. /osoblje (F218): traka na dnu telefona, od md naviše bočna, sa brojem aktivnih porudžbina.
 * /panel/porudzbine (vlasnik, showAccount=false): vodoravni tabovi unutar panela vlasnika.
 */
export function StaffNav({ base = STAFF_BASE, showAccount = true }: { base?: string; showAccount?: boolean } = {}) {
  const t = useTranslations("StaffNav");
  const pathname = usePathname();
  const ctx = useStaffOrdersOptional();
  const count = ctx?.load.kind === "ready" ? ctx.orders.length : 0;
  const tPanel = useTranslations("PanelNav");
  const ready = ctx?.load.kind === "ready";

  // F219: vlasnikova bočna traka je van ove pretplate, pa joj ekran porudžbina javlja tačan broj.
  useEffect(() => {
    if (base !== STAFF_BASE && ready) window.dispatchEvent(new CustomEvent(ACTIVE_COUNT_EVENT, { detail: count }));
  }, [base, ready, count]);

  if (base !== STAFF_BASE) {
    // Stolovi, Istorija i Proizvodi imaju svoj naslov (h1); na „Aktivne“ je ovo jedini.
    const Title = pathname === base ? "h1" : "p";
    return (
      <>
      <Title className={`${PAGE_TITLE} px-4 pt-5 md:px-7 md:pt-7`}>{tPanel("orders")}</Title>
      <nav aria-label={t("label")} data-testid="staff-nav" className="flex flex-wrap items-center gap-x-1 border-b px-2 md:px-4">
        {staffNav(base).map(({ key, href }) => {
          const active = isStaffTabActive(href, pathname, base);
          return (
            <Link
              key={key}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-[3px] px-2.5 text-[15px] sm:px-3 sm:text-base focus-visible:outline-2 ${active ? "border-primary font-bold" : "border-transparent font-medium hover:bg-muted"}`}
            >
              <StaffIcon name={key} size={20} className="max-sm:hidden" />
              {t(key)}
            </Link>
          );
        })}
      </nav>
      </>
    );
  }

  const account = pathname === "/nalog";
  return (
    <nav
      aria-label={t("label")}
      data-testid="staff-nav"
      className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-stretch border-t bg-card px-1.5 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] text-card-foreground md:static md:flex-col md:flex-nowrap md:gap-1 md:border-0 md:bg-transparent md:px-3.5 md:py-0"
    >
      {staffNav(base).map(({ key, href }) => {
        const active = isStaffTabActive(href, pathname, base);
        const badge = key === "active" && count > 0;
        return (
          <Link
            key={key}
            href={href}
            aria-current={active ? "page" : undefined}
            aria-describedby={badge ? "staff-active-count" : undefined}
            className={`${ITEM} ${active ? ITEM_ACTIVE : ITEM_IDLE}`}
          >
            <span className={`${PILL} ${active ? "bg-primary text-primary-foreground md:bg-transparent md:text-inherit" : ""}`}>
              <StaffIcon name={key} />
            </span>
            <span className="max-w-full truncate md:flex-1">{t(key)}</span>
            {badge && (
              <span
                aria-hidden="true"
                data-testid="active-count"
                className={`absolute -top-0.5 ml-10 h-[22px] min-w-[22px] rounded-full px-1.5 text-center text-[13px] leading-[22px] font-bold md:static md:ml-0 md:h-[26px] md:min-w-[26px] md:text-[15px] md:leading-[26px] ${active ? "bg-foreground text-background md:bg-sidebar md:text-sidebar-foreground" : "bg-foreground text-background md:bg-sidebar-primary md:text-sidebar-primary-foreground"}`}
              >
                {count}
              </span>
            )}
          </Link>
        );
      })}
      {showAccount && (
        <a href="/nalog" aria-current={account ? "page" : undefined} className={`${ITEM} shrink-0 ${account ? ITEM_ACTIVE : ITEM_IDLE}`}>
          <span className={`${PILL} ${account ? "bg-primary text-primary-foreground md:bg-transparent md:text-inherit" : ""}`}>
            <StaffIcon name="account" />
          </span>
          <span className="max-md:sr-only">{t("account")}</span>
          <span aria-hidden="true" className="md:hidden">
            {t("accountShort")}
          </span>
        </a>
      )}
      {count > 0 && (
        <span id="staff-active-count" className="sr-only">
          {t("activeCount", { count })}
        </span>
      )}
    </nav>
  );
}
