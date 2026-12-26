import Link from "next/link";
import { Logo } from "@/components/brand/logo";

/** Bijela kartica javnih stranica (prijava, registracija, stanja naloga, 404). */
export const PUBLIC_CARD = "flex w-full max-w-md flex-col gap-4 rounded-[20px] border border-t-4 border-t-brand-orange bg-card p-6 text-card-foreground shadow-[0_18px_40px_-24px_rgb(14_23_38/45%)] sm:p-8";
export const PUBLIC_TITLE = "text-[27px] leading-tight font-bold tracking-tight [overflow-wrap:anywhere] sm:text-[32px]";

/** F220: svijetli okvir javnih stranica sa logom; `homeLink` čini logo linkom na početnu. */
export function PublicShell({ homeLink = false, children }: { homeLink?: boolean; children: React.ReactNode }) {
  const logo = <Logo size={52} />;
  return (
    <div className="theme-brand flex flex-1 flex-col items-center gap-6 px-4 py-8 sm:justify-center sm:py-12" data-testid="public-shell">
      <header className="flex justify-center">
        {homeLink ? (
          <Link href="/" className="inline-flex min-h-11 items-center rounded-lg">
            {logo}
          </Link>
        ) : (
          logo
        )}
      </header>
      <main className="flex w-full justify-center">{children}</main>
    </div>
  );
}
