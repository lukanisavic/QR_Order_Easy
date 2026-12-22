import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { LANDING_ROUTES } from "@/lib/landing/nav";

export async function LandingHero() {
  const t = await getTranslations("Landing");
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center sm:px-8">
      <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">{t("title")}</h1>
      <p className="max-w-xl text-base text-muted-foreground sm:text-lg">{t("subtitle")}</p>
      <Link href={LANDING_ROUTES.register} className={buttonVariants({ size: "lg", className: "h-11 px-6 text-base" })}>
        {t("cta")}
      </Link>
    </section>
  );
}
