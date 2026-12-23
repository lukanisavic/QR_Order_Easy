import Link from "next/link";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
  const t = await getTranslations("NotFound");
  return { title: t("title") };
}

/** Tamna, prevedena stranica 404 (tema dolazi iz korijenskog layouta). */
export default async function NotFound() {
  const t = await getTranslations("NotFound");
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="text-muted-foreground">{t("body")}</p>
      <Link href="/" className="text-primary underline underline-offset-4">
        {t("home")}
      </Link>
    </main>
  );
}
