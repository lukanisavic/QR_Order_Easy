/** F216 (AS-203): traka na dnu — Meni, Moje, Konobar, Plati i istaknuta Korpa sa brojem stavki. */
import { gt } from "@/lib/guest/t";

export type GuestTab = "menu" | "orders" | "waiter" | "pay" | "cart";

const TABS = [
  { tab: "menu", label: "navMenu", testId: "tab-menu", icon: "M5 4H19V20H5ZM9 8H15M9 12H15M9 16H13" },
  { tab: "orders", label: "navOrders", testId: "my-orders-button", icon: "M6 3H18V21L15 19L12 21L9 19L6 21ZM9 8H15M9 12H15" },
  { tab: "waiter", label: "navWaiter", testId: "tab-waiter", icon: "M4 17H20M5.5 17C5.5 12.5 8 9.5 12 9.5C16 9.5 18.5 12.5 18.5 17M12 9.5V7M3 20H21" },
  { tab: "pay", label: "navPay", testId: "want-to-pay", icon: "M3 6H21V18H3ZM3 10H21M7 15H10" },
  { tab: "cart", label: "basket", testId: "cart-button", icon: "M3 4H5L7.5 15H18L20.5 7H6M9 19.5V19.51M17 19.5V19.51" },
] as const;

type Props = {
  tab: GuestTab;
  count: number;
  onSelect: (tab: GuestTab) => void;
  /** Stavke koje se trenutno ne mogu otvoriti. */
  disabled?: Partial<Record<GuestTab, boolean>>;
};

export function BottomNav({ tab, count, onSelect, disabled }: Props) {
  return (
    <nav aria-label={gt("navLabel")} className="fixed inset-x-0 bottom-0 z-50 h-[var(--guest-nav)] border-t-[1.5px] border-foreground bg-card" data-testid="guest-nav">
      <div className="mx-auto grid h-[78px] max-w-xl grid-cols-5 px-2 pb-2.5 pt-1.5">
        {TABS.map((t) => {
          const current = tab === t.tab;
          const cart = t.tab === "cart";
          return (
            <button
              key={t.tab}
              type="button"
              onClick={() => onSelect(t.tab)}
              disabled={disabled?.[t.tab]}
              aria-current={current ? "page" : undefined}
              className={`relative flex cursor-pointer flex-col items-center justify-end gap-[3px] rounded-xl text-[13px] disabled:opacity-60 ${current ? "font-bold" : "font-medium"}`}
              data-testid={t.testId}
            >
              <span
                className={`flex h-[34px] w-[54px] items-center justify-center rounded-full ${cart ? "guest-accent" : current ? "bg-secondary" : ""}`}
                data-testid={cart ? "cart-pill" : undefined}
              >
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d={t.icon} />
                </svg>
              </span>
              {gt(t.label)}
              {cart && (
                <span
                  className={
                    count > 0
                      ? "absolute -top-[3px] right-1 h-[22px] min-w-[22px] rounded-full bg-foreground px-[5px] text-center text-[13px] font-bold leading-[22px] text-white"
                      : "sr-only"
                  }
                  data-testid="cart-count"
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
