/**
 * Pure helpers for guest menu branding (venue logo + brand colour).
 *
 * No I/O — safe to import in unit tests without mocking.
 *
 * AS-098: Meni gosta prikazuje logo i glavnu boju lokala.
 */
import type { CSSProperties } from "react";
import { readableTextColor } from "@/lib/venue/settings";

/**
 * Returns an inline style object with the --brand-color CSS custom property
 * set to the venue's brand colour when one is provided.
 *
 * Apply this on the page container so the variable is available
 * to all descendant elements (header accent bar, future cart buttons, etc.).
 *
 * @param brandColor - hex colour string (e.g. "#ff6600") or null
 */
export function buildBrandStyle(brandColor: string | null): CSSProperties | undefined {
  if (!brandColor) return undefined;
  const contrast = readableTextColor(brandColor);
  return (contrast ? { "--brand-color": brandColor, "--brand-contrast": contrast } : { "--brand-color": brandColor }) as unknown as CSSProperties;
}
