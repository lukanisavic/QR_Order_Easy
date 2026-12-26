/** F218: linijske ikonice panela osoblja, putanje iz odobrenih ekrana (design/Konobar.dc.html). Ukras: tekst stoji uz njih. */
const PATHS = {
  active: "M6 3H18V21L15 19L12 21L9 19L6 21ZM9 8H15M9 12H15",
  tables: "M3 9H21M5 9V19M19 9V19M3 9L5 5H19L21 9",
  history: "M12 7V12L15 14M4 12A8 8 0 1 0 7 5.8M4 4V8H8",
  products: "M8 6H20M8 12H20M8 18H20M4 6V6.01M4 12V12.01M4 18V18.01",
  account: "M12 11.5A3.5 3.5 0 1 0 12 4.5A3.5 3.5 0 0 0 12 11.5ZM5 20C5 16 8 14 12 14C16 14 19 16 19 20",
  soundOn: "M4 10V14H7L12 18V6L7 10ZM15.5 9C17 10.5 17 13.5 15.5 15M18 6.5C21 9.5 21 14.5 18 17.5",
  soundOff: "M4 10V14H7L12 18V6L7 10ZM16 9.5L21 14.5M21 9.5L16 14.5",
  waiter: "M6 17V11C6 7.5 8.5 5 12 5C15.5 5 18 7.5 18 11V17M4 17H20M10.5 20H13.5M12 5V3.5",
  pay_card: "M3 6H21V18H3ZM3 10H21M7 15H10",
  pay_cash: "M3 7H21V17H3ZM12 14.5A2.5 2.5 0 1 0 12 9.5A2.5 2.5 0 0 0 12 14.5M6 10V10.01M18 14V14.01",
  offline: "M12 3L22 20H2ZM12 10V14M12 17V17.01",
} as const;

export type StaffIconName = keyof typeof PATHS;

export function StaffIcon({ name, size = 23, className = "" }: { name: StaffIconName; size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" data-icon={name} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={PATHS[name]} />
    </svg>
  );
}
