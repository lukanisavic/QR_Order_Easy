/**
 * Zaglavlje prvog ekrana menija: logo lokala (ili zamjenski znak), „MENI“, naziv lokala i sto.
 *
 * AS-098: logo lokala; glavna boja lokala je na natpisima i dugmadima (--brand-color na <main>).
 */
import { LogoImage } from "@/components/guest/logo-image";
import { GuestMark } from "@/components/guest/mark";
import { gt } from "@/lib/guest/t";
import { tableText } from "@/lib/guest/table-text";

type GuestHeaderProps = {
  venueName: string;
  tableName: string;
  logoUrl: string | null;
};

export function GuestHeader({ venueName, tableName, logoUrl }: GuestHeaderProps) {
  return (
    <header className="flex flex-col items-center text-center" data-testid="guest-header">
      {logoUrl ? <LogoImage src={logoUrl} alt={venueName} /> : <GuestMark />}
      <h1 className="mt-2 text-[46px] font-extrabold uppercase leading-none tracking-[0.02em]">{gt("pageTitle")}</h1>
      <p className="mt-1.5 max-w-full text-base font-semibold uppercase tracking-[0.1em] [overflow-wrap:anywhere]" data-testid="venue-name">
        {venueName}
      </p>
      <p className="mt-1 max-w-full text-[15px] text-muted-foreground [overflow-wrap:anywhere]" data-testid="table-name">
        {tableText(tableName)}
      </p>
    </header>
  );
}
