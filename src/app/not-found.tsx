import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PublicShell, PUBLIC_CARD, PUBLIC_TITLE } from "@/components/brand/public-shell";

export async function generateMetadata() {
  const t = await getTranslations("NotFound");
  return { title: t("title") };
}

/** Svijetla, prevedena stranica 404 (tema dolazi iz korijenskog layouta). */
export default async function NotFound() {
  const t = await getTranslations("NotFound");
  return (
    <PublicShell>
      <section className={`${PUBLIC_CARD} items-center text-center`}>
        <h1 className={PUBLIC_TITLE}>{t("title")}</h1>
        <p className="text-lg text-muted-foreground">{t("body")}</p>
        <Link href="/" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 text-base font-bold text-primary-foreground">
          {t("home")}
        </Link>
      </section>
    </PublicShell>
  );
}
