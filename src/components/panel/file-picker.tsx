import type { ChangeEventHandler } from "react";
import { BTN_LINE } from "@/components/panel/ui";

type Props = {
  id: string;
  buttonLabel: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  /** Naziv izabrane datoteke (ili tekst da nije izabrana); bez njega se ne prikazuje. */
  status?: string;
  disabled?: boolean;
  testId?: string;
};

/**
 * F220: prevedeno dugme umjesto preglednikovog „Choose File“. Polje za datoteku ostaje u stranici (samo vizuelno
 * skriveno), pa se i dalje dosegne tasterom Tab, otvara sa Enter/razmak i ima ime za čitač ekrana.
 */
export function FilePicker({ id, buttonLabel, onChange, status, disabled, testId }: Props) {
  return (
    <div className="relative flex flex-wrap items-center gap-3">
      <input id={id} type="file" accept="image/jpeg,image/png,image/webp" className="peer sr-only" onChange={onChange} disabled={disabled} data-testid={testId} />
      <label
        htmlFor={id}
        className={`${BTN_LINE} inline-flex cursor-pointer items-center justify-center hover:bg-muted peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:pointer-events-none peer-disabled:opacity-50`}
      >
        {buttonLabel}
      </label>
      {status !== undefined && (
        <span aria-live="polite" className="min-w-0 text-base text-muted-foreground [overflow-wrap:anywhere]">
          {status}
        </span>
      )}
    </div>
  );
}
