/**
 * F216: ekran jedne stavke donje trake (Korpa, Moje, Konobar, Plati). Leži preko menija iznad trake, pa meni ispod
 * ostaje kakav je bio (grupa, kategorija, položaj).
 */
import type { ReactNode, Ref } from "react";
import { GuestDecor } from "@/components/guest/decor";

type Props = { label: string; testId: string; children: ReactNode; ref?: Ref<HTMLDivElement> };

export function GuestPanel({ label, testId, children, ref }: Props) {
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="fixed inset-x-0 top-0 bottom-[var(--guest-nav)] isolate z-40 overflow-y-auto overscroll-contain bg-background outline-none"
      role="dialog"
      aria-label={label}
      data-testid={testId}
    >
      <GuestDecor />
      <div className="mx-auto max-w-xl px-5 py-[22px]">{children}</div>
    </div>
  );
}
