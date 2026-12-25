import { GuestTabs } from "./guest-tabs";
import { productName } from "./product-names";
import type { MockT } from "./types";

const PRODUCTS = [
  ["espresso", false],
  ["long", false],
  ["cappuccino", true],
  ["macchiato", true],
  ["domestic", false],
  ["iced", true],
] as const;

/** Korak „Izaberi“: spisak jedne kategorije (design/Main.dc.html, spisak). */
export function GuestListScreen({ t }: { t: MockT }) {
  return (
    <div className="flex h-[844px] w-[390px] flex-col bg-[#f3f1ea] text-[#3b2015]">
      <div className="flex-1 px-5 pt-[30px]">
        <div className="grid grid-cols-[48px_minmax(0,1fr)_48px] items-center">
          <span role="presentation" title={t("mock.back")} className="flex size-12 items-center justify-center rounded-full border-[1.5px] border-[#3b2015] bg-white">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5L8 12L15 19" />
            </svg>
          </span>
          <div className="text-center text-[32px] font-extrabold uppercase tracking-[0.02em]">{t("mock.coffeeTitle")}</div>
        </div>
        <div className="mt-[22px] rounded-2xl border-[1.5px] border-[#3b2015] bg-[#fffdf8] px-4 py-1">
          {PRODUCTS.map(([key, described], i) => (
            <div key={key} className={`flex items-center gap-2.5 py-3.5 ${i ? "border-t border-[#ddd6c5]" : ""}`}>
              <div className="min-w-0 flex-1">
                <div className="text-[17px] font-semibold leading-[1.25]">{productName(t, key)}</div>
                {described ? <div className="mt-[3px] text-[14px] leading-[1.35] text-[#6b5446]">{t(`mock.descriptions.${key}`)}</div> : null}
              </div>
              <div className="whitespace-nowrap text-[16px] font-semibold tabular-nums">{t(`mock.prices.${key}`)}</div>
              <div className="flex h-11 w-[88px] flex-none items-center justify-center rounded-xl bg-[#f2a534] text-[16px] font-bold">{t("mock.add")}</div>
            </div>
          ))}
        </div>
      </div>
      <GuestTabs t={t} />
    </div>
  );
}
