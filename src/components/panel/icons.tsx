/** F219: linijske ikonice navigacije vlasnika, putanje iz odobrenog ekrana (design/Vlasnik.dc.html). Ukras: tekst stoji uz njih. */
import type { PanelNavKey } from "@/lib/panel/nav";

const PATHS: Record<PanelNavKey | "account" | "menu" | "close", string> = {
  home: "M4 11L12 4L20 11V20H14V14H10V20H4Z",
  orders: "M6 3H18V21L15 19L12 21L9 19L6 21ZM9 8H15M9 12H15",
  tables: "M3 9H21M5 9V19M19 9V19M3 9L5 5H19L21 9",
  categories: "M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z",
  products: "M8 6H20M8 12H20M8 18H20M4 6V6.01M4 12V12.01M4 18V18.01",
  staff: "M9 11A3.2 3.2 0 1 0 9 4.6A3.2 3.2 0 0 0 9 11ZM3 20C3 16 5.5 14 9 14C12.5 14 15 16 15 20M16 5A3 3 0 0 1 16 11M17.5 14.3C20 15 21 17 21 20",
  stats: "M4 20H20M7 20V12M12 20V6M17 20V15",
  settings: "M12 9A3 3 0 1 0 12 15A3 3 0 0 0 12 9ZM12 3V6M12 18V21M3 12H6M18 12H21M5.6 5.6L7.8 7.8M16.2 16.2L18.4 18.4M18.4 5.6L16.2 7.8M7.8 16.2L5.6 18.4",
  account: "M12 11.5A3.5 3.5 0 1 0 12 4.5A3.5 3.5 0 0 0 12 11.5ZM5 20C5 16 8 14 12 14C16 14 19 16 19 20",
  menu: "M4 6H20M4 12H20M4 18H20",
  close: "M6 6L18 18M18 6L6 18",
};

export function PanelNavIcon({ name, size = 23 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d={PATHS[name]} />
    </svg>
  );
}
