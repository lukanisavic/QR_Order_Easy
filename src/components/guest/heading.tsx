/**
 * F217: isto zaglavlje za spisak kategorije, Korpu, Moje, Konobar i Plati: okruglo dugme za povratak lijevo, naslov u
 * sredini (dugačak se lomi), po želji sitan red ispod. Na ovim ekranima nema ukrasa iza naslova (vidi GuestDecor).
 */
import type { ReactNode, Ref } from "react";

type Props = {
  title: string;
  level?: "h1" | "h2";
  onBack: () => void;
  backLabel: string;
  backTestId: string;
  /** Sitan red ispod naslova (sto). */
  subtitle?: ReactNode;
  titleRef?: Ref<HTMLHeadingElement>;
  titleTestId?: string;
};

export function GuestHeading({ title, level: Title = "h2", onBack, backLabel, backTestId, subtitle, titleRef, titleTestId }: Props) {
  return (
    <div className="mb-[22px]" data-testid="guest-heading">
      <div className="grid grid-cols-[48px_minmax(0,1fr)_48px] items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={backLabel}
          className="flex size-12 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-foreground bg-white"
          data-testid={backTestId}
        >
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5L8 12L15 19" />
          </svg>
        </button>
        <Title
          ref={titleRef}
          tabIndex={titleRef ? -1 : undefined}
          className="text-center text-[clamp(1.375rem,7.5vw,2rem)] font-extrabold uppercase leading-[1.1] tracking-[0.02em] [overflow-wrap:anywhere]"
          data-testid={titleTestId}
        >
          {title}
        </Title>
      </div>
      {subtitle && <p className="mt-1 text-center text-[15px] text-muted-foreground [overflow-wrap:anywhere]">{subtitle}</p>}
    </div>
  );
}
