/**
 * Header component for the guest menu page.
 *
 * Displays the venue logo, venue name, and table name.
 * Renders a coloured accent bar when the venue has a brand colour set,
 * consuming the --brand-color CSS variable defined by the parent page.
 *
 * AS-098: Meni gosta prikazuje logo i glavnu boju lokala.
 */
import { gt } from "@/lib/guest/t";

type GuestHeaderProps = {
  /** Display name of the venue. */
  venueName: string;
  /** Display name of the table (e.g. "Sto 3"). */
  tableName: string;
  /** Public URL of the venue logo, or null if the venue has no logo. */
  logoUrl: string | null;
  /**
   * Hex brand colour of the venue (e.g. "#ff6600"), or null.
   * When provided, an accent bar in this colour is shown and the
   * --brand-color CSS variable is applied to this element.
   */
  brandColor: string | null;
};

export function GuestHeader({ venueName, tableName, logoUrl, brandColor }: GuestHeaderProps) {
  return (
    <header className="mb-6" data-testid="guest-header">
      {/* Coloured accent bar — visible only when the venue has a brand colour */}
      {brandColor && (
        <div
          className="mb-4 h-1 w-full rounded"
          style={{ backgroundColor: "var(--brand-color)" }}
          data-testid="brand-color-bar"
          aria-hidden="true"
        />
      )}

      {/* Venue logo — rendered only when a URL is available */}
      {logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={venueName}
          className="mb-3 h-12 w-auto object-contain"
          data-testid="venue-logo"
        />
      )}

      <h1 className="text-2xl font-bold" data-testid="venue-name">
        {venueName}
      </h1>
      <p className="text-sm text-muted-foreground" data-testid="table-name">
        {gt("tableLabel").replace("{name}", tableName)}
      </p>
    </header>
  );
}
