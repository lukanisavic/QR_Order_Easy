import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PublicShell, PUBLIC_CARD, PUBLIC_TITLE } from "@/components/brand/public-shell";
import { TEXT_LINK } from "@/components/panel/ui";
import { safeNext } from "@/lib/auth/login";
import { LoginForm } from "./login-form";

export async function PrijavaContent({ searchParams }: { searchParams: Promise<{ next?: string | string[]; registered?: string | string[] }> }) {
  const t = await getTranslations("Login");
  const sp = await searchParams;
  const raw = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const registered = (Array.isArray(sp.registered) ? sp.registered[0] : sp.registered) === "1";
  const next = raw ? safeNext(raw) : undefined;
  return (
    <PublicShell homeLink>
      <section className={PUBLIC_CARD}>
        <h1 className={PUBLIC_TITLE}>{t("title")}</h1>
        {registered && (
          <p role="status" className="rounded-xl bg-accent px-4 py-3 text-base text-accent-foreground">
            {t("registeredNotice")}
          </p>
        )}
        <LoginForm next={next} />
        <p className="flex flex-wrap items-center justify-center gap-x-2 text-base text-muted-foreground">
          {t("noAccount")}
          <Link href="/registracija" className={TEXT_LINK}>
            {t("registerLink")}
          </Link>
        </p>
      </section>
    </PublicShell>
  );
}
