import type { ReactNode } from "react";

/**
 * Okvir telefona 276×576; sadržaj se crta u mjerama 390×844 i umanjuje (kao u odobrenom ekranu).
 * Ukras sa izmišljenim podacima: čitač ekrana dobija samo opis.
 */
export function PhoneFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="relative h-[576px] w-[276px] shrink-0 overflow-hidden rounded-[44px] border-[9px] border-brand-navy bg-brand-navy shadow-[0_30px_60px_-24px_rgba(14,23,38,.45)]"
    >
      <div aria-hidden="true" className="relative h-[558px] w-[258px] overflow-hidden rounded-[35px] bg-brand-navy">
        <div className="h-[844px] w-[390px] origin-top-left scale-[0.6615] leading-normal">{children}</div>
      </div>
    </div>
  );
}
