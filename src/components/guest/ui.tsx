/** F217: zajednički izgled ekrana gosta (design/Main.dc.html): uokvirena kartica, dugmad, polje i velika ikonica. */
import type { KeyboardEvent } from "react";

export const CARD = "rounded-2xl border-[1.5px] border-foreground bg-card";
const BUTTON = "w-full cursor-pointer rounded-[14px] px-4 py-2 text-lg font-bold disabled:cursor-default";
/** Glavno dugme u boji lokala. */
export const PRIMARY = `guest-accent min-h-12 disabled:opacity-60 ${BUTTON}`;
/** Onemogućeno dugme sa odbrojavanjem: neutralno, da tekst ostane čitljiv. */
export const SECONDARY = `min-h-12 border-[1.5px] border-foreground bg-secondary ${BUTTON}`;
/** 16 px slova: iOS tada ne zumira stranicu na fokus; scroll-my drži polje dalje od ivice kad se otvori tastatura. */
export const INPUT = "h-[46px] w-full min-w-0 scroll-my-24 rounded-xl border-[1.5px] border-input bg-white px-3.5 text-base";

/** „Gotovo“ / Enter na tastaturi telefona zatvara tastaturu. */
export function closeKeyboard(e: KeyboardEvent<HTMLInputElement>) {
  if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur();
}

export function PanelIcon({ d, size = 56 }: { d: string; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className="mx-auto">
      <path d={d} />
    </svg>
  );
}
