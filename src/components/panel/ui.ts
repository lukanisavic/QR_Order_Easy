/** F219: zajedničke klase panela vlasnika. Samo tokeni teme; iste komponente koristi i superadmin. */
export { CARD, EMPTY, ERROR_BOX, PAGE_TITLE } from "@/components/staff/ui";

export const PAGE = "w-full max-w-6xl px-4 pt-5 pb-10 text-left md:px-7 md:pt-7";
export const SECTION_TITLE = "text-xl font-bold";
/** Dugme od najmanje 44 px. */
export const BTN = "h-auto min-h-11 rounded-xl px-4 text-base font-semibold";
/** Glavna radnja stranice (jedna po stranici). */
export const BTN_MAIN = "h-auto min-h-12 rounded-xl px-5 text-base font-bold";
/** Sporedna radnja sa jasnim obrubom (uz variant="outline"). */
export const BTN_LINE = `${BTN} border-[1.5px] border-input bg-card`;
export const FIELD = "h-auto min-h-11 rounded-xl border-[1.5px] bg-card px-3 text-base md:text-base";
export const SELECT = "min-h-11 w-full rounded-xl border-[1.5px] border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
/** Link koji izgleda kao sporedno dugme (44 px). */
export const LINK_BTN = "inline-flex min-h-11 items-center justify-center rounded-xl border-[1.5px] border-input bg-card px-4 text-base font-semibold text-card-foreground hover:bg-muted focus-visible:outline-2";
/** Obični link u tekstu stranice, sa dodirnom metom od 44 px. */
export const TEXT_LINK = "inline-flex min-h-11 items-center text-base font-medium text-brand-link underline underline-offset-4";
