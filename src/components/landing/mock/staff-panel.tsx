import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import type { MockT } from "./types";

const NAV = [
  ["active", "M6 3H18V21L15 19L12 21L9 19L6 21ZM9 8H15M9 12H15"],
  ["tables", "M3 9H21M5 9V19M19 9V19M3 9L5 5H19L21 9"],
  ["history", "M12 7V12L15 14M4 12A8 8 0 1 0 7 5.8M4 4V8H8"],
  ["products", "M8 6H20M8 12H20M8 18H20M4 6V6.01M4 12V12.01M4 18V18.01"],
  ["account", "M12 11.5A3.5 3.5 0 1 0 12 4.5A3.5 3.5 0 0 0 12 11.5ZM5 20C5 16 8 14 12 14C16 14 19 16 19 20"],
] as const;

const BELL = "M6 17V11C6 7.5 8.5 5 12 5C15.5 5 18 7.5 18 11V17M4 17H20M10.5 20H13.5M12 5V3.5";

function Glyph({ d, size }: { d: string; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="flex-none">
      <path d={d} />
    </svg>
  );
}

const BTN = "flex min-h-[46px] items-center justify-center rounded-xl px-4 text-[16px]";

export function Order({ t, table, ago, lines, note, number, total, primary, secondary }: {
  t: MockT;
  table: string;
  ago: string;
  lines: [number, string][];
  note?: boolean;
  number: string;
  total: string;
  primary: string;
  secondary?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#c9d0db] bg-white p-4">
      <div className="flex items-baseline justify-between">
        <div className="text-[22px] font-bold">{t(`mock.${table}`)}</div>
        <span className="text-[15px] text-[#4a5568]">{t(`mock.${ago}`)}</span>
      </div>
      <div className="my-2.5 text-[17px]">
        {lines.map(([qty, item]) => (
          <div key={item}>
            <b>{qty} ×</b> {t(`mock.items.${item}`)}
          </div>
        ))}
      </div>
      {note ? <div className="mb-2.5 rounded-[10px] bg-[#FFF1D6] px-3 py-2 text-[15px]">{t("mock.note")}</div> : null}
      <div className="flex justify-between text-[16px] text-[#4a5568]">
        <span>{number}</span>
        <b className="text-brand-navy">{t(`mock.totals.${total}`)}</b>
      </div>
      <div className="mt-3.5 flex gap-2">
        <div className={`${BTN} flex-1 bg-brand-orange font-bold`}>{t(`mock.${primary}`)}</div>
        {secondary ? <div className={`${BTN} border-[1.5px] border-[#8c96a8] font-semibold`}>{t(`mock.${secondary}`)}</div> : null}
      </div>
    </div>
  );
}

function Column({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="mb-3 text-[18px] font-bold">
        {title} <span className="font-medium text-[#4a5568]">{count}</span>
      </div>
      <div className="flex flex-col gap-3.5">{children}</div>
    </div>
  );
}

/** Statična slika panela osoblja 1280×800 (design/Konobar.dc.html); veličina prati širinu okvira. */
export function StaffPanelMock({ t }: { t: MockT }) {
  return (
    <div
      role="img"
      aria-label={t("mock.staffAlt")}
      className="staff-mock relative w-full overflow-hidden rounded-[20px] border border-[#c3cad6] bg-brand-bg"
    >
      <div
        aria-hidden="true"
        className="absolute left-0 top-0 flex h-[800px] w-[1280px] origin-top-left text-left leading-normal text-brand-navy"
      >
        <div className="flex w-[236px] flex-none flex-col bg-brand-navy px-3.5 py-[22px] text-white">
          <div className="px-2 pb-[26px]">
            <Logo variant="dark" size={50} />
          </div>
          <div className="flex flex-col gap-1">
            {NAV.map(([key, path]) => (
              <div key={key} className={`flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-[17px] ${key === "active" ? "bg-brand-orange font-bold text-brand-navy" : "font-medium"}`}>
                <Glyph d={path} size={23} />
                <span className="flex-1">{t(`mock.nav.${key}`)}</span>
                {key === "active" ? <span className="flex size-[26px] items-center justify-center rounded-full bg-brand-navy text-[15px] font-bold text-white">4</span> : null}
              </div>
            ))}
          </div>
          <div className="mt-auto border-t border-[#33425c] px-3.5 pt-4">
            <div className="text-[17px] font-semibold">{t("mock.user")}</div>
            <div className="text-[15px] text-[#c3cbd9]">{t("mock.venueStaff")}</div>
          </div>
        </div>
        <div className="min-w-0 flex-1 px-7 py-[26px]">
          <div className="flex items-center justify-between">
            <div className="text-[32px] font-bold tracking-[-0.02em]">{t("mock.activeTitle")}</div>
            <div className="flex min-h-[46px] items-center gap-2.5 rounded-xl border-[1.5px] border-[#8c96a8] bg-white px-4 text-[16px] font-semibold">
              <Glyph d="M4 10V14H7L12 18V6L7 10ZM15.5 9C17 10.5 17 13.5 15.5 15M18 6.5C21 9.5 21 14.5 18 17.5" size={22} />
              {t("mock.soundOn")}
            </div>
          </div>
          <div className="mb-[26px] mt-5 flex gap-3.5">
            {([
              ["table3", "callText", BELL],
              ["table7", "payText", "M3 6H21V18H3ZM3 10H21M7 15H10"],
            ] as const).map(([table, text, icon]) => (
              <div key={text} className="flex flex-1 items-center gap-3.5 rounded-2xl border-[1.5px] border-brand-orange bg-[#FFE9C2] px-3.5 py-3">
                <Glyph d={icon} size={30} />
                <div className="min-w-0 flex-1">
                  <div className="text-[18px] font-bold">{t(`mock.${table}`)}</div>
                  <div className="text-[16px]">{t(`mock.${text}`)}</div>
                </div>
                <div className={`${BTN} bg-brand-navy font-bold text-white`}>{t("mock.resolved")}</div>
              </div>
            ))}
          </div>
          <div className="flex items-start gap-5">
            <Column title={t("mock.waiting")} count={2}>
              <Order t={t} table="table4" ago="now" lines={[[2, "coffee"], [1, "lemonade"]]} note number="#23" total="a" primary="accept" secondary="reject" />
              <Order t={t} table="table1" ago="ago2" lines={[[1, "salad"], [2, "draft"]]} number="#22" total="b" primary="accept" secondary="reject" />
            </Column>
            <Column title={t("mock.preparing")} count={1}>
              <Order t={t} table="table7" ago="ago6" lines={[[2, "salad"], [1, "juice"]]} number="#21" total="c" primary="markReady" />
            </Column>
            <Column title={t("mock.ready")} count={1}>
              <Order t={t} table="table2" ago="ago9" lines={[[3, "coffee"], [1, "pie"]]} number="#20" total="d" primary="markServed" />
            </Column>
          </div>
        </div>
      </div>
    </div>
  );
}
