import type { MockT } from "./types";

const TABS = [
  ["menu", "M5 4H19V20H5ZM9 8H15M9 12H15M9 16H13"],
  ["mine", "M6 3H18V21L15 19L12 21L9 19L6 21ZM9 8H15M9 12H15"],
  ["waiter", "M4 17H20M5.5 17C5.5 12.5 8 9.5 12 9.5C16 9.5 18.5 12.5 18.5 17M12 9.5V7M3 20H21"],
  ["pay", "M3 6H21V18H3ZM3 10H21M7 15H10"],
  ["cart", "M3 4H5L7.5 15H18L20.5 7H6M9 19.5V19.51M17 19.5V19.51"],
] as const;

/** Traka na dnu menija gosta (design/Main.dc.html). */
export function GuestTabs({ t, active = "menu", badge }: { t: MockT; active?: "menu" | "cart"; badge?: number }) {
  return (
    <div className="relative grid h-[78px] flex-none grid-cols-5 border-t-[1.5px] border-[#3b2015] bg-[#fffdf8] px-2 pb-2.5 pt-1.5 text-[13px]">
      {TABS.map(([key, path]) => (
        <div key={key} className={`relative flex flex-col items-center justify-end gap-[3px] ${key === active ? "font-bold" : "font-medium"}`}>
          <span
            className={`flex h-[34px] w-[54px] items-center justify-center rounded-[17px] ${key === "cart" ? "bg-[#f2a534]" : key === active ? "bg-[#ece7d9]" : ""}`}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d={path} />
            </svg>
          </span>
          {t(`mock.tabs.${key}`)}
          {key === "cart" && badge ? (
            <span className="absolute -top-[3px] right-1.5 h-[22px] min-w-[22px] rounded-full bg-[#3b2015] px-[5px] text-center text-[13px] font-bold leading-[22px] text-white">{badge}</span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
