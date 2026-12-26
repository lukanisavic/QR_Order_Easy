import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PublicShell, PUBLIC_CARD, PUBLIC_TITLE } from "@/components/brand/public-shell";
import { TEXT_LINK } from "@/components/panel/ui";
import { RegisterForm } from "./register-form";

export async function generateMetadata() {
  const t = await getTranslations("Register");
  return { title: t("title") };
}

export default async function RegistracijaPage() {
  const t = await getTranslations("Register");
  return (
    <PublicShell homeLink>
      <section className={PUBLIC_CARD}>
        <div>
          <h1 className={PUBLIC_TITLE}>{t("title")}</h1>
          <p className="mt-1 text-base text-muted-foreground">{t("subtitle")}</p>
        </div>
        <RegisterForm />
        <p className="flex flex-wrap items-center justify-center gap-x-2 text-base text-muted-foreground">
          {t("haveAccount")}
          <Link href="/prijava" className={TEXT_LINK}>
            {t("loginLink")}
          </Link>
        </p>
      </section>
    </PublicShell>
  );
}
