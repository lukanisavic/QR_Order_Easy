/**
 * F216: ekran jedne stavke donje trake (Korpa, Moje, Konobar, Plati). Leži preko menija iznad trake, pa meni ispod
 * ostaje kakav je bio (grupa, kategorija, položaj).
 *
 * F217: svi imaju isto zaglavlje (GuestHeading) sa dugmetom „Zatvori“.
 */
import type { ReactNode, Ref } from "react";
import { GuestDecor } from "@/components/guest/decor";
import { GuestHeading } from "@/components/guest/heading";
import { gt } from "@/lib/guest/t";

type Props = {
  title: string;
  subtitle?: ReactNode;
  testId: string;
  closeTestId: string;
  onClose: () => void;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
};

export function GuestPanel({ title, subtitle, testId, closeTestId, onClose, children, ref }: Props) {
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="fixed inset-x-0 top-0 bottom-[var(--guest-nav)] isolate z-40 overflow-y-auto overscroll-contain bg-background outline-none"
      role="dialog"
      aria-label={title}
      data-testid={testId}
    >
      <GuestDecor top={false} />
      <div className="mx-auto max-w-xl px-5 py-[22px]">
        <GuestHeading title={title} subtitle={subtitle} onBack={onClose} backLabel={gt("cartClose")} backTestId={closeTestId} />
        {children}
      </div>
    </div>
  );
}
