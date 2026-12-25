import type { MockT } from "./types";

/** Međunarodni nazivi pića isti su na oba jezika; ostali se prevode (mock.products). */
const INTERNATIONAL: Record<string, string> = { espresso: "Espresso", cappuccino: "Cappuccino", macchiato: "Latte macchiato" };

export const productName = (t: MockT, key: string) => INTERNATIONAL[key] ?? t(`mock.products.${key}`);
