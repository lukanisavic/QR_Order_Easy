import { GuestTabs } from "./guest-tabs";
import { productName } from "./product-names";
import type { MockT } from "./types";

const LINES = [
  ["espresso", "espresso2", 2],
  ["cappuccino", "cappuccino", 1],
] as const;

/** Korak „Poruči“: korpa (design/Main.dc.html, korpa). */
export function CartScreen({ t }: { t: MockT }) {
  return (
    <div className="flex h-[844px] w-[390px] flex-col bg-[#f3f1ea] text-[#3b2015]">
      <div className="flex-1 px-5 pt-9">
        <div className="text-center text-[32px] font-extrabold tracking-[0.02em]">{t("mock.cartTitle")}</div>
        <div className="mb-5 mt-1 text-center text-[15px] text-[#6b5446]">{t("mock.table1")}</div>
        <div className="rounded-2xl border-[1.5px] border-[#3b2015] bg-[#fffdf8] px-4 pb-4 pt-1">
          {LINES.map(([key, price, qty]) => (
            <div key={key} className="flex items-center gap-3 border-b border-[#ddd6c5] py-3.5">
              <div className="min-w-0 flex-1">
                <div className="text-[17px] font-semibold">{productName(t, key)}</div>
                <div className="mt-0.5 text-[15px] text-[#6b5446]">{t(`mock.prices.${price}`)}</div>
              </div>
              <div className="grid h-11 w-[116px] grid-cols-[40px_minmax(0,1fr)_40px] items-center rounded-xl border-2 border-[#f2a534] text-center text-[17px] font-bold">
                <span>−</span>
                <span>{qty}</span>
                <span>+</span>
              </div>
            </div>
          ))}
          <div className="mb-1.5 mt-4 text-[15px] font-semibold">{t("mock.noteLabel")}</div>
          <div className="flex h-[46px] items-center rounded-xl border-[1.5px] border-[#a89a85] bg-white px-3.5 text-[16px] text-[#6b5446]">{t("mock.notePlaceholder")}</div>
          <div className="mt-[18px] flex justify-between text-[21px] font-bold">
            <span>{t("mock.total")}</span>
            <span>{t("mock.prices.total")}</span>
          </div>
        </div>
        <div className="mt-[18px] flex h-14 items-center justify-center rounded-[14px] bg-[#f2a534] text-[19px] font-bold">{t("mock.send")}</div>
      </div>
      <GuestTabs t={t} active="cart" badge={3} />
    </div>
  );
}
