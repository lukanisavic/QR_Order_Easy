import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { buttonVariants } from "@/components/ui/button";
import { LANDING_NAV } from "@/lib/landing/nav";

export async function LandingHeader() {
  const t = await getTranslations("Landing");
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-8">
      <Link href="/" className="inline-flex min-h-11 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <Logo variant="dark" />
      </Link>
      <nav aria-label={t("navLabel")} className="flex flex-wrap items-center gap-2">
        {LANDING_NAV.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className={buttonVariants({ variant: item.key === "register" ? "outline" : "ghost", size: "default", className: "h-11 px-4" })}
          >
            {t(`nav.${item.key}`)}
          </Link>
        ))}
        <LocaleSwitcher />
      </nav>
    </header>
  );
}
