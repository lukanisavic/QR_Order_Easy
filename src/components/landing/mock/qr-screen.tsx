import type { MockT } from "./types";

/** Prvi korak na telefonu: QR kod na stolu (design/Pocetna.dc.html, k0), u mjerama okvira 258×558. */
export function QrScreen({ t }: { t: MockT }) {
  return (
    <div className="flex h-[844px] w-[390px] flex-col items-center justify-center gap-[39px] bg-brand-navy text-center text-white">
      <svg width="287" height="287" viewBox="0 0 100 100">
        <rect x="14" y="14" width="72" height="72" rx="7" fill="#ffffff" />
        <path d="M4 26V14A10 10 0 0 1 14 4H26M74 4H86A10 10 0 0 1 96 14V26M96 74V86A10 10 0 0 1 86 96H74M26 96H14A10 10 0 0 1 4 86V74" stroke="#F2A01E" strokeWidth="4.5" strokeLinecap="round" fill="none" />
        <path fill="#0E1726" fillRule="evenodd" d="M21 21H41V41H21ZM25 25V37H37V25ZM28.5 28.5H33.5V33.5H28.5ZM59 21H79V41H59ZM63 25V37H75V25ZM66.5 28.5H71.5V33.5H66.5ZM21 59H41V79H21ZM25 63V75H37V63ZM28.5 66.5H33.5V71.5H28.5ZM46 21H51V27H46ZM51 30H55V36H51ZM46 40H51V46H46ZM21 46H27V51H21ZM32 46H40V51H32ZM55 46H62V51H55ZM68 46H73V54H68ZM46 55H51V63H46ZM56 58H62V64H56ZM66 60H79V64H66ZM46 68H54V73H46ZM60 70H65V79H60ZM71 70H79V79H71Z" />
        <path className="phone-scan" d="M10 50H90" stroke="#F2A01E" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <div className="text-[33px] font-bold">{t("mock.table1")}</div>
    </div>
  );
}
