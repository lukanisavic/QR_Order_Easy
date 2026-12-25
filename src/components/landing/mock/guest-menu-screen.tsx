import Image from "next/image";
import { GuestTabs } from "./guest-tabs";
import type { MockT } from "./types";

const CATEGORIES = [
  ["coffee", "kafa"],
  ["tea", "caj"],
  ["juices", "sokovi"],
  ["beer", "pivo"],
  ["wine", "vino"],
  ["cocktails", "kokteli"],
  ["spirits", ""],
] as const;

/** Statična slika menija gosta (design/Main.dc.html, početni ekran). */
export function GuestMenuScreen({ t }: { t: MockT }) {
  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#f3f1ea] text-[#3b2015]">
      <svg width="390" height="844" viewBox="0 0 390 844" fill="none" className="absolute inset-0">
        <path d="M0 0H138C128 46 96 58 62 70C30 82 24 118 0 132Z" fill="#e6e3d6" />
        <path d="M390 420C340 440 318 500 262 520C196 544 150 520 96 566C52 604 36 660 0 676V844H390Z" fill="#e9e6da" />
        <path d="M390 0V96C362 92 352 66 326 52C302 40 290 20 292 0Z" fill="#e6e3d6" />
        <g stroke="#c3bda6" strokeWidth="1.4" strokeLinecap="round">
          <path d="M18 118C34 84 58 52 96 26" />
          <path d="M36 86C22 80 16 68 18 54C32 58 40 70 36 86Z" />
          <path d="M54 62C40 52 38 40 44 28C56 36 60 48 54 62Z" />
          <path d="M50 68C64 72 78 68 86 56C72 50 58 54 50 68Z" />
          <path d="M372 128C358 92 344 66 312 38" />
          <path d="M362 100C376 92 380 80 376 66C364 72 358 86 362 100Z" />
          <path d="M336 58C348 48 350 36 344 24C332 32 328 46 336 58Z" />
        </g>
      </svg>
      <div className="relative flex-1 px-5 pt-[22px]">
        <div className="flex flex-col items-center text-center">
          <svg width="58" height="58" viewBox="0 0 58 58" fill="none">
            <circle cx="29" cy="29" r="28" fill="#3b2015" />
            <path d="M17 26H37V33C37 38.5 33 42 27 42C21 42 17 38.5 17 33Z" fill="#f3f1ea" />
            <path d="M37 28H40C46 28 46 37 36 36.5" stroke="#f3f1ea" strokeWidth="2.6" />
            <path d="M23 21C21 18 25 17 23 13M30 21C28 18 32 17 30 13" stroke="#f3f1ea" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <div className="mt-2 text-[46px] font-extrabold leading-none tracking-[0.02em]">{t("mock.menuTitle")}</div>
          <div className="mt-1.5 text-[16px] font-semibold tracking-[0.1em]">{t("mock.venueName")}</div>
          <div className="mt-1 text-[15px] text-[#6b5446]">{t("mock.table1")}</div>
        </div>
        <div className="mb-[22px] mt-[18px] grid grid-cols-2 gap-1 rounded-[14px] border-[1.5px] border-[#3b2015] bg-white p-1 text-center text-[17px] font-bold">
          <div className="flex h-[46px] items-center justify-center rounded-[10px] bg-[#f2a534]">{t("mock.drinks")}</div>
          <div className="flex h-[46px] items-center justify-center">{t("mock.food")}</div>
        </div>
        <div className="grid grid-cols-3 gap-x-2.5 gap-y-5">
          {CATEGORIES.map(([key, image]) => (
            <div key={key} className="flex flex-col items-center">
              <div className="size-[98px] rounded-full border-2 border-[#3b2015] bg-white p-[3px]">
                {image ? (
                  <Image src={`/galerija/${image}.webp`} alt="" width={88} height={88} className="size-full rounded-full object-cover" />
                ) : (
                  <div className="flex size-full items-center justify-center rounded-full bg-[#ece7d9]">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#3b2015" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8 3H16M9 3V8C9 10 7 11 7 14V20C7 20.6 7.4 21 8 21H16C16.6 21 17 20.6 17 20V14C17 11 15 10 15 8V3M7 15H17" />
                    </svg>
                  </div>
                )}
              </div>
              <div className="relative -mt-[15px] flex min-h-[30px] w-full items-center justify-center rounded-[9px] border-[1.5px] border-[#3b2015] bg-[#f2a534] px-1 py-[5px] text-center text-[12.5px] font-bold uppercase tracking-[0.03em] shadow-[2px_2px_0_#3b2015]">
                {t(`mock.categories.${key}`)}
              </div>
            </div>
          ))}
        </div>
      </div>
      <GuestTabs t={t} />
    </div>
  );
}
