/** F219: zajedničke klase panela vlasnika. Samo tokeni teme, jer iste komponente koristi i superadmin (tamna tema do F220). */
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
export const FILE_INPUT =
  "w-full min-w-0 text-base file:mr-3 file:min-h-11 file:rounded-xl file:border-[1.5px] file:border-solid file:border-input file:bg-card file:px-4 file:font-semibold file:text-card-foreground";
