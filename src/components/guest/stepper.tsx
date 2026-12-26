/** F217: − količina + u okviru boje lokala (spisak kategorije i korpa). Dodirne mete su 44 px. */
import { gt } from "@/lib/guest/t";
import { MAX_QUANTITY } from "@/lib/guest/cart";

type Props = {
  quantity: number;
  /** Naziv proizvoda, da čitač ekrana zna na šta se dugme odnosi. */
  name: string;
  onChange: (quantity: number) => void;
  testIds: { decrease: string; quantity: string; increase: string };
  className?: string;
};

const BUTTON = "flex h-11 cursor-pointer items-center justify-center rounded-[10px] text-[22px] font-semibold leading-none disabled:cursor-default disabled:opacity-35";

export function QuantityStepper({ quantity, name, onChange, testIds, className = "" }: Props) {
  return (
    <div role="group" aria-label={name} className={`guest-stepper grid h-12 shrink-0 grid-cols-[44px_minmax(0,1fr)_44px] items-center rounded-xl bg-card text-center ${className}`}>
      <button type="button" className={BUTTON} aria-label={`${gt("cartDecrease")}: ${name}`} data-testid={testIds.decrease} onClick={() => onChange(quantity - 1)}>
        −
      </button>
      <span className="justify-self-center whitespace-nowrap text-[17px] font-bold tabular-nums" data-testid={testIds.quantity} aria-live="polite">
        {quantity}
      </span>
      <button
        type="button"
        className={BUTTON}
        aria-label={`${gt("cartIncrease")}: ${name}`}
        data-testid={testIds.increase}
        disabled={quantity >= MAX_QUANTITY}
        onClick={() => onChange(quantity + 1)}
      >
        +
      </button>
    </div>
  );
}
