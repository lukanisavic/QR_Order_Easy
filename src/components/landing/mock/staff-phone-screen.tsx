import { Logo } from "@/components/brand/logo";
import { Order } from "./staff-panel";
import type { MockT } from "./types";

const NAV = [
  ["active", "M6 3H18V21L15 19L12 21L9 19L6 21ZM9 8H15M9 12H15"],
  ["tables", "M3 9H21M5 9V19M19 9V19M3 9L5 5H19L21 9"],
  ["history", "M12 7V12L15 14M4 12A8 8 0 1 0 7 5.8M4 4V8H8"],
  ["products", "M8 6H20M8 12H20M8 18H20M4 6V6.01M4 12V12.01M4 18V18.01"],
  ["account", "M12 11.5A3.5 3.5 0 1 0 12 4.5A3.5 3.5 0 0 0 12 11.5ZM5 20C5 16 8 14 12 14C16 14 19 16 19 20"],
] as const;

/** Korak „Osoblje dobija porudžbinu“: telefon konobara (design/KonobarTelefon.dc.html). */
export function StaffPhoneScreen({ t }: { t: MockT }) {
  return (
    <div className="flex h-[844px] w-[390px] flex-col overflow-hidden bg-brand-bg text-brand-navy">
      <div className="flex flex-none items-center justify-between bg-brand-navy px-4 pb-3 pt-6">
        <Logo variant="dark" size={42} />
        <span className="flex size-[46px] items-center justify-center rounded-xl border-[1.5px] border-[#5b6a84] text-white">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 10V14H7L12 18V6L7 10ZM15.5 9C17 10.5 17 13.5 15.5 15M18 6.5C21 9.5 21 14.5 18 17.5" />
          </svg>
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden px-4 py-[18px]">
        <div className="mb-3.5 text-[27px] font-bold tracking-[-0.02em]">{t("mock.activeTitle")}</div>
        <div className="mb-[18px] flex items-center gap-3.5 rounded-2xl border-[1.5px] border-brand-orange bg-[#FFE9C2] px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <div className="text-[18px] font-bold">{t("mock.table3")}</div>
            <div className="text-[16px]">{t("mock.callText")}</div>
          </div>
          <div className="flex min-h-[46px] items-center rounded-xl bg-brand-navy px-4 text-[16px] font-bold text-white">{t("mock.resolved")}</div>
        </div>
        <div className="flex flex-col gap-3.5">
          <Order t={t} table="table1" ago="now" lines={[[2, "coffee"], [1, "lemonade"]]} note number="#23" total="a" primary="accept" secondary="reject" />
          <Order t={t} table="table4" ago="ago2" lines={[[1, "salad"], [2, "draft"]]} number="#22" total="b" primary="accept" secondary="reject" />
        </div>
      </div>
      <div className="grid flex-none grid-cols-5 border-t border-[#c9d0db] bg-white px-1.5 pb-3 pt-2 text-[13px]">
        {NAV.map(([key, path]) => (
          <div key={key} className={`flex min-h-[52px] flex-col items-center justify-center gap-[3px] ${key === "active" ? "font-bold" : "font-medium"}`}>
            <span className={`flex h-[31px] w-[52px] items-center justify-center rounded-2xl ${key === "active" ? "bg-brand-orange" : ""}`}>
              <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={path} />
              </svg>
            </span>
            {t(`mock.nav.${key}`)}
          </div>
        ))}
      </div>
    </div>
  );
}
