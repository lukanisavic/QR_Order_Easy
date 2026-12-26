/** F216 (AS-201): ikonica za kategoriju bez slike (sopstveni crteži; lucide se koristi samo u panelima). */
import type { MenuGroup } from "@/lib/menu/groups";

const ICONS = {
  bottle: "M8 3H16M9 3V8C9 10 7 11 7 14V20C7 20.6 7.4 21 8 21H16C16.6 21 17 20.6 17 20V14C17 11 15 10 15 8V3M7 15H17",
  bowl: "M3 13H21C21 17 17 20 12 20C7 20 3 17 3 13ZM6 13C6 10 8 8.5 10 9.5C11 7 14 7 15 9.5C17 9 18 11 18 13",
  glass: "M5 4H19L17 20C17 20.6 16.6 21 16 21H8C7.4 21 7 20.6 7 20ZM6 10H18M14 4L16 1.8",
  cutlery: "M6 3V8C6 10 7 11 9 11C11 11 12 10 12 8V3M9 3V21M18 21V3C15.5 4.5 15 8 15 13H18",
};

function iconFor(name: string, group: MenuGroup): string {
  if (/žestok|rakij|viski|votk|liker/i.test(name)) return ICONS.bottle;
  if (/predjel|meze|čorb|supe/i.test(name)) return ICONS.bowl;
  return group === "hrana" ? ICONS.cutlery : ICONS.glass;
}

export function CategoryIcon({ name, group }: { name: string; group: MenuGroup }) {
  return (
    <span className="flex size-full items-center justify-center rounded-full bg-muted" data-testid="category-icon">
      <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={iconFor(name, group)} />
      </svg>
    </span>
  );
}
